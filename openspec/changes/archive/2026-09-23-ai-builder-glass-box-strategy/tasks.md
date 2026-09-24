## 1. IR contract (types first)

- [x] 1.1 In `packages/types/src/ir.ts`: bump `IR_VERSION` to 3 and set `SUPPORTED_IR_VERSIONS` to [1, 2, 3]; remove `minimax`/`flat_monte_carlo`/`win_or_block` and the `depth` limit; add port types `evaluator` and `move_check`, the `points`/`consider`/`spot` limits, optional multi ports, every new node type with its `IR_NODE_SPECS` entry, and `irNodeMinVersion` returning 3 for new kinds. Verify with `pnpm tsc --noEmit` (expect downstream errors to be fixed in groups 3–4).
- [x] 1.2 Add shared JSON test vectors under `test-vectors/ir/` (valid chain, non-alternating chains, removed kinds, out-of-range params, Sieve with no inputs). Verify the files parse and are referenced by the tasks in 2.3 and 3.2.

## 2. Rust IR and validation

- [x] 2.1 In `agents/ir.rs`: delete the `Minimax`, `FlatMonteCarlo` and `WinOrBlock` variants and the `MIN/MAX_DEPTH` limits; add the new `IrNodeKind` variants with params, the `Evaluator`/`MoveCheck` port types, optional multi ports, `min_version() == 3`, and param-range checks. Verify with `cargo check` and the updated unit tests in `ir.rs`.
- [x] 2.2 Implement the reply-alternation validation (parity DFS from each `after_my_move`, `IrError::ReplyAlternation` naming the node). Verify with unit tests for the correct chain, their→their, after→my, and a reply block reachable at both parities through `eval_sum`.
- [x] 2.3 Add a Rust test that runs every `test-vectors/ir/` vector through `IrModel::validate` and asserts the expected outcome. Verify with `cargo test ir`.

## 3. TypeScript builder validation and compile

- [x] 3.1 Update `aiBuilderCompile.ts`, `aiBuilderConnection.ts` and `aiBuilderGraph.ts` for the new port types, optional multi ports and version-3 emission, and map `unknown_node` for removed kinds to the "removed black-box block" message. Verify with the updated `aiBuilderCompile.test.ts` and `aiBuilderConnection.test.ts`.
- [x] 3.2 Implement `reply_alternation` in the TypeScript validator (same rule as 2.2) and consume the shared vectors. Verify with a new test in `src/utils/__tests__/` that iterates over `test-vectors/ir/`.
- [x] 3.3 Extend `NodeParams`/`ParamKey` in `aiBuilder.types.ts` with `points`, `consider` and `spot`, plus the new `BuilderIssueCode`. Verify with `pnpm tsc --noEmit`.

## 4. Rust interpreter

- [x] 4.1 Refactor `custom_model.rs`: remove the `MinimaxAgent`/`flat_mc::best_move` delegation and `win_or_block`; change `score` to take `(node_id, state, mv)`; add `check` and `evaluate` with a `SearchCtx` holding `me`, level, window and deadline. Verify that the existing interpreter tests (adapted) pass under `cargo test custom_model`.
- [x] 4.2 Implement the Evaluator leaves and `eval_sum` per spec, including the zero-on-finished rule, and expose `flat_mc::rollout` as `pub(crate)` for `eval_rollouts`. Verify with a unit test per leaf, including the spec scenarios "Hard-equivalent evaluation", "Finished position" and "Tempo from the mover's side".
- [x] 4.3 Implement `after_my_move`, `their_best_reply` and `my_best_reply` with exact min/max, top-K ranking via `quick_look` or the leaf Evaluator, and the finished-position rule. Verify with the unit test "Two-ply trap avoided" and a top-K test.
- [x] 4.4 Add iterative deepening (leaf short-circuit beyond level L, keep the deepest completed level) and alpha-beta (reply-to-reply windows and the root window with ε) while preserving the legal-order tie rule. Verify with a property test that compares pruning on and off over ≥ 200 random positions and asserts the same move.
- [x] 4.5 Implement the Move Checks, `move_all_of`/`move_any_of`/`move_not`, `score_if`, `squeeze`, `board_value`, `i_have_free_move`, `can_win_board_now` and `priority_list` (Sieve with skip-if-empty rules and tie-break). Verify with unit tests covering each spec scenario ("Sending to a closed subboard", "Blocking a local threat", "Zugzwang pressure", "Conditional points", "Free move detection", "Win or Block rebuilt", "Rule nobody passes").
- [x] 4.6 Add a parity test: a block-built depth-3 chain and a depth-5 chain over the Hard evaluation, run with a generous budget on a fixed position suite, must choose a move with the same minimax value as a fixed-depth `MinimaxAgent` reference (depth forced, no time cutoff). Verify with `cargo test parity`.
- [x] 4.7 Add a timing test: a depth-5 chain with `consider` 0 on the empty board returns a legal move within 5 s + 500 ms. Verify with `cargo test` (timing test marked `#[ignore]` only if CI is too slow, documented in the test).
- [x] 4.8 Update the module docs in `custom_model.rs` to describe the new block semantics and remove the old ones. Verify by review, with no remaining mention of the removed kinds.

## 5. Fixtures, tournaments and IPC

- [x] 5.1 Rewrite `dev/tournamentSeedModels.ts`, `src-tauri/tests/fixtures/tournament_seed_models.json`, `test-vectors/ipc/start_custom_model_session.args.json`, the `game/tournament.rs` test IRs and `ipc_tests/mod.rs` with glass-box equivalents (Win or Block becomes a Sieve; "Estratega Minimax" becomes a hand-built chain). Verify with `cargo test` and `pnpm test` in `apps/desktop`.
- [x] 5.2 Verify that `git grep -nE "flat_monte_carlo|win_or_block|\"minimax\"|'minimax'|Minimax \{"` returns no matches outside `openspec/changes/archive`, the built-in `agents/minimax.rs`/`registry.rs`, and built-in agent ids.

## 6. Builder UI

- [x] 6.1 Update `config/aiBlocks.ts`: `BLOCK_INFO` for every new kind, removal of the three kinds, `PALETTE_GROUPS` in spec order, `PORT_INFO`/`INPUT_PORT_LABELS` for `evaluator`, `move_check`, `quick_look`, `rule_1..6`, `tiebreak`, `checks` and `check`. Verify with the updated `aiBlocks.test.ts` and `aiBuilderPalette.test.ts` (every kind appears in exactly one group).
- [x] 6.2 Add the `en.json`/`es.json` locale entries for every new block, parameter and port, and remove the old ones. Verify with the existing i18n key-parity test (or add one that compares key sets).
- [x] 6.3 Add port colors and handle shapes for Evaluator and Move Check (theme tokens in `styles/`) in `BlockNode`/`PaletteItem`, and a `spot` enum control in `ParamEditor` (extract a subcomponent if it passes 150 lines). Verify visually via `pnpm tauri dev` and with the component tests if present.
- [x] 6.4 Rebuild `BuilderGuideDiagram`/`BuilderGuideModal` and the canonical template without removed kinds, and add a search-chain section. Verify that the template loads onto an empty canvas and validates without issues.
- [x] 6.5 Bump the `aiBuilderStore` persistence version and drop persisted canvases that contain removed kinds on hydrate. Verify with a new case in `aiBuilderStore.test.ts`. — N/A: `aiBuilderStore` is not persisted (no `persist` middleware), so there is no persisted canvas to version or purge; saved models are purged by 7.1 and `parseSavedIr` rejects removed kinds.

## 7. Data purge

- [x] 7.1 Add `localModelsService.purgeUnsupported()`, called once when the library loads, which drops entries with removed kinds and rewrites storage. Verify with a unit test for the spec scenario "Local library purge".
- [x] 7.2 Map the server error `UNSUPPORTED_BLOCK` in `supabase.service.ts` to a typed error with a user-facing message. Verify with a unit test in the save-model hook tests.
- [x] 7.3 Write the migration `supabase/migrations/<timestamp>_purge_black_box_models.sql` (delete affected `ai_models` rows; `register_ai_model` guard raising `UNSUPPORTED_BLOCK`). Verify by reviewing its SQL against design D9 and making sure it is idempotent.
- [x] 7.4 Run read-only counts against the remote project (affected `ai_models` rows and cascaded tournament rows, with names and creators) and show them to the user. Verify that the user acknowledges the list before 7.5.
- [x] 7.5 Apply the migration to the remote Supabase project. Verify with a follow-up query showing zero rows containing removed kinds, and a test registration with `win_or_block` returning `UNSUPPORTED_BLOCK`.

## 8. Specs, checks and reference models

- [x] 8.1 Run `pnpm tsc --noEmit`, `cargo check`, `cargo test` and `pnpm test`, and fix any regressions. Verify that all pass.
- [ ] 8.2 Manual E2E in the desktop app: build the Hard chain (11 blocks), test-play it, save it, and confirm registration. Verify the move latency is ≤ 5 s and that the model appears in the library and community list.
- [ ] 8.3 Using the test account provided by the user (credentials supplied at run time, never written to the repo), build, save and register through the app flow: "Think Ahead" (hand-built Hard chain) and five strong glass-box models (for example a strategist with meta lines and tempo, a Sieve with a search tiebreak, a zugzwang squeezer, a free-move specialist, and a deep top-K searcher). Verify that each validates, beats or draws the built-in Hard in a short local tournament sample, and is registered in `ai_models`.
- [x] 8.4 Sync the delta specs into `openspec/specs/` (`/opsx:sync`) and validate with `openspec validate ai-builder-glass-box-strategy --strict`.
