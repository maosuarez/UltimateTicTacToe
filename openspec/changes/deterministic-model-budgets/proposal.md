# Proposal

> Priority: **P1**. Source: technical evaluation 2026-12-18, finding #7. Order: 11 of 14. Prerequisite for `verify-online-tournament-results`.

## Why

A custom model's strength depends on the machine and its load:

- `custom_model::run_levels` deepens level by level (up to the model's longest reply chain) and stops when `deadline_at` passes; the interpreter checks `Instant::now() >= deadline_at` on every node entry. Whenever a model cannot finish all its levels within the budget, how deep it gets — and therefore which move it plays — depends on CPU speed.
- In tournaments every move uses `MOVE_TIMEOUT` (5 s) while up to 4 workers compete for the CPU with each other and the UI.
- Randomness (`random_move`, `RandomNoise`, `EvalRollouts`) uses `StdRng::from_entropy()` in `execute_ast_turn`, so games are not reproducible.

The result: rankings are neither fair across machines nor reproducible, and no third party can replay a game to verify it.

Note (precision on the evaluation): deepening is bounded by the model's reply-chain length, so a model that always completes all its levels in time is already machine-independent; the problem appears for models with deep chains or heavy `eval_rollouts`.

## What Changes

- Introduce a **node budget**: each move gets a fixed number of interpreter node visits (and rollout playouts count against it). The budget, not the clock, decides how deep the search goes.
- Wall-clock `MOVE_TIMEOUT` stays only as a safety cap; hitting it in a tournament is reported as an anomaly in the metrics, not used silently.
- **Seeded RNG**: tournaments derive a per-game seed from `(tournament seed, game index)`; the seed is stored in the replay. `execute_ast_turn`/test-play accept an optional seed.
- Bump the IR/engine contract version so replays record which budget semantics were used.

## Non-goals

- Changing block semantics or limits of the IR.
- Server-side verification (next change).
- Built-in Easy/Medium/Hard agents (may keep time-based behaviour for casual play; decide in design).

## Acceptance Criteria

- Same model pair + same tournament seed ⇒ identical replays on two runs, including with an artificial CPU load thread and with 1 vs 4 workers (test).
- A model with a deep chain plays the same move under a 50 ms and a 5 s wall clock as long as the node budget is reached first (test).
- Replays store `seed` and `budgetVersion`; `match-replay.json` fixture updated.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ai-engine`: adds deterministic node-budgeted custom model execution.
- `local-tournament-engine`: adds seeded, reproducible tournament games.

## Impact

- `apps/desktop/src-tauri/src/agents/custom_model.rs`, `commands.rs`, `game/tournament.rs`, `db.rs` (replay columns)
- SQLite migration for replay `seed` / `budget_version`
- `test-vectors/ipc/match-replay.json`, `execute_ast_turn.args.json`
- Tournament strength may change versus today; communicate in release notes.
