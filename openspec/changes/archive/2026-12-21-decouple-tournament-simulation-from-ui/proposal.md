# Proposal

> Priority: **P1**. Source: technical evaluation 2026-12-18, finding #6 (throttle). Order: 9 of 14.

## Why

Tournament parallelism is not real. In `apps/desktop/src-tauri/src/game/tournament.rs`, every worker calls `Shared::emit_move` after each move; it locks the single shared `move_throttle` and sleeps until 16 ms have passed since the previous emission. With N workers the whole tournament is therefore capped at ~60 moves per second regardless of `workers`, and simulation speed is tied to the UI animation cadence. This is what the current "Fast-Forward Match Visualization" requirement literally asks for ("insert a minimum 16ms delay between consecutive emissions"), so the spec itself has to change.

Complication: the engine metrics (`tournament-performance-metrics`, "Engine Metrics") are fed from `elapsedMs` of every `tournament-move` event (`tournamentStore.ts`), so emissions cannot simply be dropped.

## What Changes

- Workers never wait for emission. Each worker publishes the latest board of its match into a per-match "latest frame" slot (overwrite, non-blocking).
- A single emitter task flushes the slots at most once per 16 ms, emitting one `tournament-move` per match that changed (latest board only; intermediate boards may be skipped). The fast-forward viewer keeps working.
- Per-move timings are no longer derived from `tournament-move`. The `tournament-progress` event with status `ended` carries `moveTimingsMs: { x: number[], o: number[] }` (or the aggregate the metrics need), and the metrics store consumes it from there.
- Add a benchmark test: with the UI throttle active, a 4-worker tournament of fast models completes in time ≈ compute time, not ≥ moves × 16 ms.

## Non-goals

- Bitboard engine or other engine performance work.
- Changing replays (still record every move).
- Cancellation (see `tournament-cancellation`).

## Acceptance Criteria

- A tournament of 2 trivial models (random-move IR), 10 games, 4 workers finishes in well under `total_moves × 16 ms` (test asserts < 25% of that bound using the fake clock).
- The viewer still animates; no two `tournament-move` events are less than 16 ms apart.
- Engine metrics (avg/max time per move, per agent) equal the values computed from every move, verified by a store test.
- `tournament-progress` fixture in `test-vectors/ipc/` updated and checked by both contract suites.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `local-tournament-engine`: "Fast-Forward Match Visualization" — throttle applies to emission only, frames may be coalesced, simulation never waits.
- `tournament-performance-metrics`: "Engine Metrics" — per-move times come from the match-ended progress event.

## Impact

- `apps/desktop/src-tauri/src/game/tournament.rs`
- `apps/desktop/src/stores/tournamentStore.ts`, `metricsStore`, `services/tournamentFrameBuffer.ts`
- `packages/types` tournament event types, `test-vectors/ipc/tournament-progress.event.json`
- UI performance: unchanged or better (fewer events); persistence unchanged.
