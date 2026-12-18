# Tasks

## 1. Contract fixtures (types first)

- [ ] 1.1 Add `test-vectors/ipc/python_agent_make_move.args.json` (`{ sessionId, gameState: { board, activeSubboard, player, validMoves } }`) and `python_agent_make_move.result.json` (`{ macroRow, macroCol }`), following the `{ "sample": ... }` convention of existing fixtures.
- [ ] 1.2 In `ipcContract.test.ts`, assert `PythonGameStatePayload` / `PythonAgentMove` match the fixtures; confirm the test passes against the current TS types.

## 2. Rust types

- [ ] 2.1 In `executor.rs`, introduce `PythonMoveRequest` (IPC, `#[serde(rename_all = "camelCase")]`) and keep `GameStatePayload` as the snake_case wire type; implement `From<PythonMoveRequest> for GameStatePayload`.
- [ ] 2.2 Add `#[serde(rename_all = "camelCase")]` to the IPC move result (`AgentMove`) or introduce a separate IPC result type.
- [ ] 2.3 Update `python_agent_make_move` to accept the IPC type and convert before calling `request_move`.

## 3. Tests

- [ ] 3.1 In `ipc_tests/contract.rs`, deserialize the args fixture into the Rust IPC type and serialize a result, asserting the fixture keys.
- [ ] 3.2 Unit test in `executor.rs`: the serialized wire payload has exactly `board`, `active_subboard`, `player`, `valid_moves`.
- [ ] 3.3 Integration test (gated on `python3` being available, skipped otherwise): spawn the bundled template agent, request one move from the initial position, assert it is in `valid_moves`.

## 4. Verification

- [ ] 4.1 `cargo test` and `cargo check` in `apps/desktop/src-tauri`; `pnpm tsc --noEmit` in `apps/desktop`.
- [ ] 4.2 Manual: play a full game against the bundled template agent in the desktop app.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive` after review.
