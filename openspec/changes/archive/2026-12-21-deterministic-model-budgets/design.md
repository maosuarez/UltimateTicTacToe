# Design

## D1. Budget unit

One unit = one `Interpreter::select`/evaluate node entry; each rollout playout move counts as one unit. Default per-move budget is chosen by benchmarking typical builder models so that the median model completes on a mid-range laptop in < 300 ms. The budget is a constant of the engine contract version, not user-configurable in v1.

Chosen value: **500,000 units** (`NODE_BUDGET`, `BUDGET_VERSION` 1). Measured with `cargo test --release node_budget_benchmark -- --ignored --nocapture` on a Ryzen 5 3500U (32 positions with 0-40 moves played, no budget):

| Models | Units p50 | Units max | ms p50 | ms max |
| --- | --- | --- | --- | --- |
| Ten tournament seed models | 1 - 11,321 | 141,409 | 0 - 9 | 103 |
| Reference models except Deep Scout | 22,182 - 42,648 | 456,060 | 45 - 88 | 974 |
| Deep Scout | 240,125 | 1,476,754 | 427 | 2,633 |

Every sample model completes all its levels within the budget except Deep Scout on open positions, where it plays its deepest completed level. At the 2-3 µs per unit measured, a full budget takes 1-1.5 s, so the 5 s cap only fires on machines more than three times slower.

## D2. Exhaustion semantics

When the budget runs out mid-level, behaviour mirrors today's deadline: keep the move of the deepest completed level, else a seeded random legal move. Because the budget is counted, not timed, the cut point is identical on every machine.

## D3. Safety cap

`MOVE_TIMEOUT` remains. If it fires before the budget is exhausted the move is still returned (deepest completed level) but flagged `timedOut` in the replay and metrics. Such games are marked non-verifiable.

## D4. RNG

`derive_seed` (SplitMix64, 53-bit results so a seed fits a JavaScript number) gives each game the seed `derive_seed(tournament_seed, schedule_index)`, which its replay stores. Every move uses a fresh generator, `StdRng::seed_from_u64(derive_seed(game_seed, moves_played))`; the parity of `moves_played` is the side. A move is therefore a pure function of (IR, position, game seed): the stateless `execute_ast_turn` with a `seed` plays the same move as a tournament game. The tournament seed is random and only needed to re-run a whole tournament; the replays keep what reproduces each game.

## D5. Persistence / performance

SQLite: two new nullable columns on replays (older replays → `NULL`, treated as "legacy, non-reproducible"). Counting nodes adds an integer increment per node: negligible.
