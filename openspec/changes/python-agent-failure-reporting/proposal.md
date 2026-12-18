# Proposal

> Priority: **P0**. Source: technical evaluation 2026-12-18, finding #4 (runner part). Order: 2 of 14. Depends on: `fix-python-agent-ipc-contract`.

## Why

When a user's Python agent misbehaves, the runner hides the cause and leaves the session in a broken state:

- `AgentProcess::spawn` sets `.stderr(Stdio::null())`, so tracebacks are discarded.
- An exception inside `act()` kills the wrapper; `read_line` returns an empty line and `request_move` reports `ExecutorError::Timeout`, which is false.
- A debugging `print()` inside user code writes to the same stdout used by the JSON-lines protocol and corrupts the response.
- On timeout the process is killed but the session stays in `PythonAgentRegistry`; every later call writes to a dead pipe and fails. `docs/agent-interface.md` promises the agent "only loses that turn".
- Errors cross IPC as free-form `String`, so the UI cannot tell a timeout from a crash.

## What Changes

- **Protocol channel isolation:** the embedded wrapper duplicates the original stdout file descriptor for protocol messages and redirects `sys.stdout` to `sys.stderr`, so user `print()` calls never reach the protocol stream.
- **Exception capture:** the wrapper catches exceptions from `mount()` and `act()` and answers with `{"error": "<type>: <message>", "traceback": "..."}` instead of dying.
- **stderr capture:** stderr is piped and drained by a background thread into a bounded ring buffer (last 64 KiB); the tail is attached to every error.
- **Typed, serializable errors:** `PythonAgentError { kind: "timeout" | "crashed" | "agentException" | "invalidResponse" | "sessionTerminated" | "spawnFailed", message, stderrTail? }` returned by every Python command.
- **Session lifecycle:** after a timeout or crash the process is killed and the session is marked terminated; later calls return `sessionTerminated` immediately. A timeout forfeits the game for the agent (see design D2), and `docs/agent-interface.md` is corrected accordingly.

## Non-goals

- Move range/legality validation (`validate-python-agent-moves`).
- UI display of the error (`surface-agent-move-failures`).
- Sandboxing (`align-python-agent-trust-model`).

## Acceptance Criteria

- An agent whose `act()` raises `ValueError("boom")` produces an `agentException` error whose message contains `ValueError: boom` and whose `stderrTail` or `traceback` contains the traceback; the process stays alive and can answer the next request.
- An agent that calls `print("debug")` before returning a valid move still produces a valid move.
- An agent that sleeps 6 s produces `timeout`; the next call on that session returns `sessionTerminated` without blocking.
- An agent that calls `sys.exit(1)` produces `crashed` (not `timeout`).
- `docs/agent-interface.md` describes the real timeout behaviour and that `print()` output goes to the log.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: adds requirements for Python agent error reporting and session lifecycle.

## Impact

- `apps/desktop/src-tauri/src/agents/executor.rs` (wrapper script, spawn, request/response, error type)
- `apps/desktop/src-tauri/src/agents/python_commands.rs` (registry state per session)
- `apps/desktop/src/types/agent.types.ts` (error DTO)
- `docs/agent-interface.md`
- `test-vectors/ipc/` (error fixture)
