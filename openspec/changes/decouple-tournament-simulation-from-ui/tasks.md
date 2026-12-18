# Tasks

## 1. Types and fixtures

- [ ] 1.1 Add `moveTimingsMs` to the ended `tournament-progress` event type (`packages/types`, Rust struct); update `test-vectors/ipc/tournament-progress.event.json`; both contract suites pass.

## 2. Rust engine

- [ ] 2.1 Replace `Shared::emit_move` blocking path with per-match latest-frame slots (`Mutex<HashMap<match_id, TournamentMove>>` or lock-free cell) written by workers without waiting.
- [ ] 2.2 Add an emitter task that flushes changed slots respecting `min_move_gap` via the existing `Throttle`/`Clock` (testable with the fake clock); stop it when the tournament ends.
- [ ] 2.3 Collect per-move elapsed times per match and attach them to the ended progress event.
- [ ] 2.4 Tests: (a) no two emissions closer than the gap; (b) simulation time with fake clock not bounded by moves × gap; (c) ended event timings count == replay move count.

## 3. Frontend

- [ ] 3.1 `tournamentStore`: feed `metricsStore.recordMove` from the ended progress event; keep the move event only for the viewer.
- [ ] 3.2 Verify `tournamentFrameBuffer` tolerates skipped move numbers; unit test.

## 4. Verification

- [ ] 4.1 `cargo test`, `cargo check`, `pnpm tsc --noEmit`.
- [ ] 4.2 Manual: 4-model tournament, compare wall time before/after; metrics panel populated.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
