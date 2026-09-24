## Why

The AI Builder is meant to be a competition of who designs the best strategy, but three of its Deciders are black boxes: `minimax` ("Think Ahead"), `flat_monte_carlo` ("Practice Games") and `win_or_block` run hard-coded engine logic. A single `Think Ahead(5)` block is literally the built-in Hard agent, so a participant can reach Hard-level strength without designing anything. At the same time the available blocks cannot express the strategic ideas that make Ultimate Tic Tac Toe deep: winning the sub-board you are in, choosing where you send the opponent, squeezing them into zugzwang, and deciding where to enter when you have a free move. This change removes the black boxes and adds transparent building blocks so that Easy-, Medium-, Hard- and stronger-level models can be built only from visible evaluations and search blocks.

## What Changes

- **BREAKING** Remove the `minimax`, `flat_monte_carlo` and `win_or_block` node kinds from the IR (TypeScript and Rust), the palette, the guide and all fixtures. The validator rejects any model that contains them.
- **BREAKING** Permanently delete every saved model that uses a removed kind: rows in Supabase `public.ai_models` (which cascades to the tournament standings and entries that reference them) and entries in the local library (`tricki-local-models`). `register_ai_model` rejects such models on the server side as well.
- Add two IR port types: `evaluator` ("Evaluator", scores a board **position** from the model's side) and `move_check` ("Move Check", true/false about **one candidate move**).
- Add Evaluator leaves with a `points` parameter: `eval_game_over`, `eval_boards_won`, `eval_two_in_row`, `eval_centers`, `eval_meta_lines`, `eval_key_boards`, `eval_tempo`, `eval_rollouts` (random playouts). Add the `eval_sum` combiner.
- Add search blocks that have no strategy of their own: `after_my_move` (Evaluator → Move Scorer), `their_best_reply` (min) and `my_best_reply` (max), which are nestable, take an optional `quick_look` Evaluator and a `consider` (top-K) parameter, and must alternate. Nesting them by hand reproduces minimax at any depth.
- Add Move Checks: `move_wins_game`, `move_wins_board`, `move_blocks_board`, `move_gives_free_move`, `move_sends_to_board_threat`, `move_sends_to_game_threat`, `move_board_is`, `move_sends_to`, plus the combinators `move_all_of`, `move_any_of` and `move_not`.
- Add Move Scorers `score_if`, `squeeze` (zugzwang pressure) and `board_value` (meta-board value of the entered sub-board). Add the Questions `i_have_free_move` and `can_win_board_now`.
- Add the `priority_list` Decider ("Sieve"). It has ordered rules; each rule narrows the candidate moves when at least one candidate passes it and is skipped otherwise. A final tie-break uses Move Scorers, or a random choice if none are connected.
- Custom-model execution keeps its guarantees (always a legal move, 5 s cap). Search blocks get transparent alpha-beta pruning and level-by-level deepening against the clock; neither changes which move is chosen when time is sufficient.
- Bump the IR to version 3. The removed kinds are gone from every version, so no accepted model can contain them.

## Capabilities

### New Capabilities
- `ai-engine/glass-box-blocks`: Catalog, semantics and validation of the transparent block set: evaluators, search combinators, move checks, new scorers, questions, the Sieve decider, alternation rules and the runtime guarantees of search blocks.

### Modified Capabilities
- `ai-engine`: The "Dynamic Custom AI Execution" requirement gains the rule that custom models contain no black-box deciders and that search is executed only through user-wired search blocks.
- `ai-engine/visual-builder`: The palette and guide expose the new categories and port types, and the canonical demo model no longer uses black-box blocks.
- `visual-ai-builder`: Real-time validation rejects removed kinds and non-alternating reply chains. Saved models that contain removed kinds are purged from the local library.

## Non-goals

- The built-in opponents in "Play vs AI" (`builtin.flat_mc.easy`, `builtin.minimax.medium`, `builtin.minimax.hard`) and their Rust agents (`minimax.rs`, `flat_mc.rs`) are **not** touched. This change only affects the AI Builder and custom models.
- No MCTS block, no learned or trainable evaluators, and no change to the 32-node limit.
- No web or mobile AI surface (the desktop-only rule stays).
- No preservation or migration path for deleted models.

## Acceptance Criteria

- The palette, the IR types and the Rust validator contain no `minimax`, `flat_monte_carlo` or `win_or_block`. An IR that contains any of them fails validation in TypeScript, in Rust and in `register_ai_model`.
- After the migration and the first app launch, no `ai_models` row and no local library entry contains a removed kind. The count of deleted rows is reported and was confirmed by the user before the migration ran.
- A model built only from blocks, `best_scored ← after_my_move ← their_best_reply ← my_best_reply ← their_best_reply ← my_best_reply ← eval_sum(eval_game_over, eval_boards_won 100, eval_two_in_row 10, eval_centers 5)`, picks the same move as `MinimaxAgent::hard()` on a fixed test-position suite when given enough time. The same holds for the depth-3 chain against `MinimaxAgent::medium()`.
- A non-alternating reply chain (for example `their_best_reply → their_best_reply`) is rejected with a clear message in the builder and in Rust.
- Every custom model still returns a legal move within the 5 s cap, including a depth-5 chain on the empty opening board.
- `pnpm tsc --noEmit`, `cargo check`, the TypeScript tests and the Rust tests pass.

## Impact

- **Types:** `packages/types/src/ir.ts` (IR v3, new port types and nodes, limits).
- **Rust:** `apps/desktop/src-tauri/src/agents/ir.rs` (validation, alternation), `custom_model.rs` (interpreter: evaluators, search, checks, sieve), `game/tournament.rs` and `ipc_tests` fixtures, `tests/fixtures/tournament_seed_models.json`, `test-vectors/ipc/start_custom_model_session.args.json`.
- **Frontend:** `config/aiBlocks.ts`, `utils/aiBuilderCompile.ts`, `aiBuilderGraph.ts`, `aiBuilderConnection.ts`, `aiBuilderPalette.ts`, builder components (port colors and shapes for the two new types, `BuilderGuideDiagram`), `locales/en.json` and `es.json`, `dev/tournamentSeedModels.ts`, `services/localModels.service.ts` (purge), and the related tests.
- **Database:** a new migration that deletes affected `ai_models` rows (cascading to tournament standings and entries) and adds a removed-kind guard to `register_ai_model`.
- **Data loss:** intentional and irreversible for the affected models, as confirmed by the user.
