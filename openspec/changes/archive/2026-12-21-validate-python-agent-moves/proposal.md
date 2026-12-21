# Proposal

> Priority: **P0**. Source: technical evaluation 2026-12-18, finding #4 (move validation). Order: 3 of 14. Depends on: `fix-python-agent-ipc-contract`, `python-agent-failure-reporting`.

## Why

`parse_agent_response` in `executor.rs` converts the agent's answer with `as_i64() ... as i8`. The cast wraps silently: `300` becomes `44`, `-200` becomes `56`, so out-of-range answers can turn into a different, plausible coordinate. Rust never checks the answer against the legal moves it sent, unlike built-in Rust agents, whose moves are validated against the game rules. The only remaining guard is `gameStore.makeMove` on the frontend, which drops invalid moves silently.

## What Changes

- Parse coordinates with `i64` → checked conversion (`u8::try_from`) and require `0..=8`; otherwise `invalidResponse` naming the value.
- Reject non-integer values (floats, booleans, strings) explicitly.
- Validate the answer against the `valid_moves` list of the request; an illegal move fails with `invalidResponse` ("illegal move [r, c]").
- An invalid response does **not** terminate the session (the user can fix nothing mid-game, but the UI decides — see `surface-agent-move-failures`).

## Non-goals

- Changing the coordinate system or protocol.
- Applying a fallback/random move on behalf of the agent.

## Acceptance Criteria

- Answers `[300, 0]`, `[-1, 0]`, `[9, 0]`, `[1.5, 0]`, `["1", 0]` each produce `invalidResponse` with the offending value in the message.
- A legal-range answer not in `valid_moves` produces `invalidResponse` mentioning "illegal move".
- A legal answer is returned unchanged.
- Unit tests cover each case; `cargo test` passes.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: adds the Python agent move validation requirement.

## Impact

- `apps/desktop/src-tauri/src/agents/executor.rs` (`parse_agent_response`, `request_move` signature receives the legal list)
