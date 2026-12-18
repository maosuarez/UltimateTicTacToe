# Design

## D1. Budget unit

One unit = one `Interpreter::select`/evaluate node entry; each rollout playout move counts as one unit. Default per-move budget is chosen by benchmarking typical builder models so that the median model completes on a mid-range laptop in < 300 ms. The budget is a constant of the engine contract version, not user-configurable in v1.

## D2. Exhaustion semantics

When the budget runs out mid-level, behaviour mirrors today's deadline: keep the move of the deepest completed level, else a seeded random legal move. Because the budget is counted, not timed, the cut point is identical on every machine.

## D3. Safety cap

`MOVE_TIMEOUT` remains. If it fires before the budget is exhausted the move is still returned (deepest completed level) but flagged `timedOut` in the replay and metrics. Such games are marked non-verifiable.

## D4. RNG

`StdRng::seed_from_u64(hash(tournament_seed, game_index, side))`. The tournament seed is generated once (OsRng) and stored with the tournament.

## D5. Persistence / performance

SQLite: two new nullable columns on replays (older replays → `NULL`, treated as "legacy, non-reproducible"). Counting nodes adds an integer increment per node: negligible.
