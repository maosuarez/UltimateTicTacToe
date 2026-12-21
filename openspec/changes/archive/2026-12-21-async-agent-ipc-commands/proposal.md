# Proposal

> Priority: **P0**. Source: technical evaluation 2026-12-18, finding #3. Order: 5 of 14. Depends on: `python-agent-failure-reporting` (registry refactor).

## Why

`request_move`, `execute_ast_turn` (`agents/commands.rs`) and `python_agent_make_move` (`agents/python_commands.rs`) are synchronous `#[tauri::command]` functions. In Tauri v2, non-async commands run on the main thread, so a heavy model freezes the window for up to the 5-second move limit. This contradicts the existing `ai-engine` requirement "Asynchronous Non-Blocking Execution", which mandates `tokio::task::spawn_blocking`.

In addition, `python_agent_make_move` holds the global `Mutex<HashMap<String, AgentProcess>>` for the whole wait, so one slow agent blocks every other Python session (including `end_python_agent_session`, which then cannot stop it).

## What Changes

- Make `request_move`, `execute_ast_turn`, `start_custom_model_session`, `start_python_agent_session` and `python_agent_make_move` `async` and run their CPU/IO work in `tokio::task::spawn_blocking`.
- Change `PythonAgentRegistry` to `Mutex<HashMap<String, Arc<Mutex<AgentProcess>>>>`: the global lock is held only to look up / insert / remove; the wait happens on the per-session lock.
- `end_python_agent_session` kills the process without waiting for an in-flight request (kill signal via a handle stored outside the session lock).
- Apply the same lock-scope rule to `AgentRegistry` if it holds its lock across `next_move`.

## Non-goals

- Changing move budgets (see `deterministic-model-budgets`).
- Tournament engine threading (already uses `spawn_blocking`).

## Acceptance Criteria

- While a custom model thinks for 5 s, the window remains responsive (no frame stalls > 100 ms measured with the devtools performance panel).
- Two Python sessions: one sleeping agent does not delay the other's move.
- `end_python_agent_session` during an in-flight request returns in < 100 ms and the request fails with `sessionTerminated`.
- Existing IPC contract tests pass unchanged (signatures seen from JS do not change).

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ai-engine`: "Asynchronous Non-Blocking Execution" names the commands it covers and forbids holding a cross-session lock while waiting.

## Impact

- `apps/desktop/src-tauri/src/agents/commands.rs`, `python_commands.rs`, `registry.rs`
- No frontend changes expected; no persistence impact. UI performance improves (main thread freed).
