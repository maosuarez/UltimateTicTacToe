# Proposal

> Priority: **P0 — blocker**. Source: technical evaluation 2026-12-18, finding #1. Order: 1 of 14.

## Why

The Python agent path is broken end to end because the IPC payload and the Rust types disagree on field casing:

- `useAgentGame.buildPayload` sends `{ board, activeSubboard, player, validMoves }` (camelCase).
- `GameStatePayload` in `apps/desktop/src-tauri/src/agents/executor.rs` declares `active_subboard` and `valid_moves` with no `#[serde(rename_all)]`, so deserialization fails with `missing field 'valid_moves'`.
- In the other direction `AgentMove` serializes `macro_row` / `macro_col`, while the frontend (`PythonAgentMove`) reads `macroRow` / `macroCol`, which are `undefined`.

Tauri only renames top-level command arguments, never nested fields. No fixture in `test-vectors/ipc/` and no test in `src-tauri/src/ipc_tests/` covers the Python commands, so CI never caught it.

The same struct is also used to write the stdin line to the Python process, whose documented wire format (`docs/agent-interface.md`) is snake_case (`valid_moves`, `active_subboard`). The IPC boundary and the Python wire format must therefore be modelled as two distinct shapes.

## What Changes

- Split the Rust types into an IPC DTO (camelCase, `#[serde(rename_all = "camelCase")]`) and a Python wire payload (snake_case, unchanged and matching `docs/agent-interface.md`), with an explicit conversion between them.
- `AgentMove` returned over IPC serializes as `{ macroRow, macroCol }`.
- Add shared fixtures `test-vectors/ipc/python_agent_make_move.args.json` and `python_agent_make_move.result.json`, checked from both Rust (`ipc_tests/contract.rs`) and TypeScript (`ipcContract.test.ts`).
- Add a Rust test that serializes the wire payload and asserts the snake_case keys documented for Python agents.

## Non-goals

- No change to the Python-facing protocol (field names, coordinates, `act()` signature).
- Error handling, timeouts and move validation are covered by `python-agent-failure-reporting` and `validate-python-agent-moves`.
- No async conversion (see `async-agent-ipc-commands`).

## Acceptance Criteria

- `invoke('python_agent_make_move', { sessionId, gameState })` with the payload built by `useAgentGame` deserializes without error.
- The frontend receives numeric `macroRow` / `macroCol`.
- The line written to the Python stdin contains `active_subboard` and `valid_moves`.
- New fixtures are read by both the Rust and the TypeScript contract suites; changing a key on either side breaks CI.
- A Python agent built from the bundled template completes a full game against a human in the desktop app.
- `cargo test` and `pnpm tsc --noEmit` pass.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: adds the Python agent IPC contract requirement (casing per boundary + shared fixtures).

## Impact

- `apps/desktop/src-tauri/src/agents/executor.rs`, `python_commands.rs`
- `apps/desktop/src-tauri/src/ipc_tests/contract.rs`
- `apps/desktop/src/types/agent.types.ts` (verify, likely unchanged)
- `apps/desktop/src/services/native/__tests__/ipcContract.test.ts`
- `test-vectors/ipc/` (2 new fixtures)
