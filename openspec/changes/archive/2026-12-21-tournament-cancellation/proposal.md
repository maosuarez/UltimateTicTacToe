# Proposal

> Priority: **P1**. Source: technical evaluation 2026-12-18, finding #6 (cancellation). Order: 10 of 14. Depends on: `decouple-tournament-simulation-from-ui` (same file, avoid conflicts).

## Why

A running local tournament cannot be stopped. `tournament.rs` documents "Cancellation is not supported"; the `aborted` flag is only set when a replay write fails. A long tournament (e.g. 6 models × 10 games, up to 5 s per move) keeps the CPU busy until it finishes, even if the user leaves the screen or closes the view.

## What Changes

- New command `cancel_local_tournament(tournamentId)` that sets a per-tournament cancellation flag (registry of running tournaments in managed state).
- Workers check the flag before starting a match and between moves; the custom-model search checks it at the same points where it checks its deadline, so a move in progress stops within ~50 ms.
- `run_local_tournament` resolves with a `cancelled` outcome containing the matches completed so far; cancelled tournaments are **not** uploaded as standings.
- Matches interrupted mid-game are discarded (no partial replay saved).
- UI: "Cancel tournament" button with confirmation; leaving the tournament view asks whether to cancel.

## Non-goals

- Pause/resume.
- Online tournament cancellation semantics (host console already has its own lifecycle).

## Acceptance Criteria

- Cancelling a running tournament returns within 1 s and no worker thread keeps running (test with fake models that loop until cancelled).
- Completed replays remain loadable; the interrupted match has no replay.
- No standings upload is attempted for a cancelled tournament (store test with mocked service).
- `cancel_local_tournament` on an unknown/finished id returns a typed `notRunning` error.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `local-tournament-engine`: adds the tournament cancellation requirement.

## Impact

- `apps/desktop/src-tauri/src/game/tournament.rs`, `agents/custom_model.rs` (cancellation check), `lib.rs` (command registration)
- `apps/desktop/src/services/native/tournament.service.ts`, `stores/tournamentStore.ts`, tournament page UI
- `test-vectors/ipc/` fixture for the new command and the `cancelled` summary
