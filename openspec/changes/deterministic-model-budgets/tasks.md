# Tasks

## 1. Contract

- [ ] 1.1 Add optional `seed` to `execute_ast_turn` args and `seed`/`budgetVersion`/`timedOut` to replays (Rust, `packages/types`, fixtures, both contract suites).

## 2. Engine

- [ ] 2.1 Add a node counter to `Interpreter`; consume on node entry and per rollout move; stop at budget (design D1–D2).
- [ ] 2.2 Benchmark builder sample models to choose the default budget; document the number in design.md.
- [ ] 2.3 Keep `MOVE_TIMEOUT` as safety cap and set `timed_out` (D3).
- [ ] 2.4 Seeded RNG in `choose_move` callers (D4).
- [ ] 2.5 Tests: same move under different wall clocks; same move with same seed; determinism under a CPU-load thread.

## 3. Tournaments and persistence

- [ ] 3.1 Tournament seed generation and per-game derivation; store in replays (SQLite migration, nullable columns).
- [ ] 3.2 Test: re-run with 1 and 4 workers produces identical replays.
- [ ] 3.3 UI: show "not reproducible" badge for legacy/timed-out replays.

## 4. Verification

- [ ] 4.1 `cargo test`, `cargo check`, `pnpm tsc --noEmit`; release note about possible strength changes.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
