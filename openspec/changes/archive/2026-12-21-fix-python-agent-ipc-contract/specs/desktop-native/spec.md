# Spec Delta

## ADDED Requirements

### Requirement: Python Agent IPC Contract
The Python agent commands SHALL use camelCase field names at the Tauri IPC boundary (including nested fields of `gameState` and of the returned move) and snake_case field names on the stdin/stdout wire to the Python process, as documented in `docs/agent-interface.md`. The Rust backend SHALL model the two shapes as distinct types with an explicit conversion. The IPC shape SHALL be pinned by shared fixtures in `test-vectors/ipc/` that both the Rust and the TypeScript contract suites read.

#### Scenario: Frontend payload is accepted
- **GIVEN** a game state encoded by `useAgentGame` as `{ board, activeSubboard, player, validMoves }`
- **WHEN** the frontend invokes `python_agent_make_move` with it
- **THEN** the command deserializes the payload without error and forwards it to the agent session

#### Scenario: Python receives the documented wire format
- **GIVEN** an IPC payload with `activeSubboard` `[1, 2]` and two `validMoves`
- **WHEN** Rust writes the request line to the Python process
- **THEN** the JSON line contains the keys `board`, `active_subboard`, `player` and `valid_moves`, and no camelCase key

#### Scenario: Frontend receives the move
- **GIVEN** the Python agent answers `{"move": [4, 7]}`
- **WHEN** the command returns to the frontend
- **THEN** the result is `{ "macroRow": 4, "macroCol": 7 }`

#### Scenario: Contract drift breaks CI
- **GIVEN** the shared fixture `test-vectors/ipc/python_agent_make_move.args.json`
- **WHEN** a field of the Rust IPC type or of the TypeScript type is renamed
- **THEN** the Rust or TypeScript contract suite fails
