# Tasks

## 1. Contract

- [x] 1.1 Add optional `seed` to `execute_ast_turn` args and `seed`/`budgetVersion`/`timedOut` to replays (Rust, `packages/types`, fixtures, both contract suites).

## 2. Engine

- [x] 2.1 Add a node counter to `Interpreter`; consume on node entry and per rollout move; stop at budget (design D1–D2).
- [x] 2.2 Benchmark builder sample models to choose the default budget; document the number in design.md.
- [x] 2.3 Keep `MOVE_TIMEOUT` as safety cap and set `timed_out` (D3).
- [x] 2.4 Seeded RNG in `choose_move` callers (D4).
- [x] 2.5 Tests: same move under different wall clocks; same move with same seed; determinism under a CPU-load thread.

## 3. Tournaments and persistence

- [x] 3.1 Tournament seed generation and per-game derivation; store in replays (SQLite migration, nullable columns).
- [x] 3.2 Test: re-run with 1 and 4 workers produces identical replays.
- [x] 3.3 UI: show "not reproducible" badge for legacy/timed-out replays.

## 4. Verification

- [x] 4.1 `cargo test`, `cargo check`, `pnpm tsc --noEmit`; release note about possible strength changes.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.

## Release note

Custom models now stop thinking after a fixed amount of work instead of when time runs out. Models with long reply chains or many rollouts may play differently than before, but the same on every computer. Replays recorded earlier are still shown, marked as not reproducible.
