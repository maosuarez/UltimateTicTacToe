## Context

- The IR (`packages/types/src/ir.ts` ↔ `apps/desktop/src-tauri/src/agents/ir.rs`) is a typed DAG with three port types. `custom_model.rs` interprets it: `select` evaluates Deciders, `condition` evaluates Questions, and `best_scored` sums per-move scores. `minimax`, `flat_monte_carlo` and `win_or_block` delegate to `MinimaxAgent`, `flat_mc::best_move` and a hard-coded tactic.
- Scorers today are pure functions of `Move` (`score(kind, mv)`); they do not see the state. The new Move Scorers and Move Checks need `(state, mv)`.
- Hashes are computed over canonical IR bytes and registered server-side (`register_ai_model`). Tournament tables reference `ai_models(model_hash, creator_user_id)` with `ON DELETE CASCADE`.
- The local library is a JSON array in `localStorage['tricki-local-models']` (`localModels.service.ts`).
- The built-in agents stay untouched (see proposal Non-goals). Only the custom-model path loses its access to `MinimaxAgent` and `flat_mc`.

## Goals / Non-Goals

**Goals:**
- A block-built depth-N chain matches `MinimaxAgent`'s choice (same minimax value) given the same evaluation and enough time.
- A hand-built depth-5 chain stays responsive (within 5 s) on the opening board.
- Wiring errors (type, alternation) are caught identically in TypeScript and Rust.

**Non-Goals:**
- Sharing search code with `minimax.rs`. The custom-model search is its own interpreter over the block graph, because `minimax.rs` hard-codes its heuristic.
- Transposition tables and move-generation optimizations beyond pruning and ordering.

## Decisions

### D1. Two new port types instead of overloading `scorer`/`condition`
`evaluator` (position → number) and `move_check` (state, move → bool) are distinct IR port types. Reusing `scorer` for positions would let a position Evaluator plug into `best_scored` with meaningless semantics, and reusing `condition` for per-move checks would make `if_then_else` ambiguous.
*Alternative:* polymorphic logic blocks (one `all_of` for both boolean types). Rejected because the existing type checker assumes a fixed output type per kind. The cost is three small extra combinators (`move_all_of`, `move_any_of`, `move_not`).

### D2. Interpreter signatures
- `score(&mut self, node_id, state, mv) -> f64`: existing scorers ignore `state`; `after_my_move`, `score_if`, `squeeze` and `board_value` use it.
- `check(&mut self, node_id, state, mv) -> bool` for Move Checks.
- `evaluate(&mut self, node_id, state, ctx: &SearchCtx) -> f64` for Evaluators, where `ctx` carries `me`, the current deepening level, the remaining reply budget along the chain, the alpha/beta window and the deadline.
Every entry still checks the deadline and `MAX_EVAL_DEPTH`. Node recursion depth stays bounded by the graph (a DAG of ≤ 32 nodes); game-tree depth is bounded by the number of reply blocks.

### D3. Hand-wired search as explicit min/max over the graph
Reply blocks compute min or max over `legal_moves(state)`, calling `evaluate(input, apply_move(state, r))`. Explicit min/max, rather than negamax, keeps the semantics readable and matches the block names.
- **Alpha-beta:** a reply block passes `(alpha, beta)` only to a child that is itself a reply block. Any other child (a leaf or `eval_sum`) is evaluated exactly. Cutoffs therefore happen only where the min/max semantics are exact.
- **Root window:** when a `best_scored` has exactly one scorer and it is an `after_my_move`, candidates share a root alpha. Each candidate is searched with `alpha = best_so_far − ε` (ε = 1e-9), so a fail-low bound is never mistaken for a tie and the tie rule ("first in legal order wins") is preserved. With several scorers, each `after_my_move` candidate uses a full window.
- **Iterative deepening:** `choose_move` runs levels L = 0, 1, …, up to the maximum reply-chain length. A reply block at chain position > L short-circuits to its *leaf Evaluator*, which is resolved once per model by following `evaluator` inputs. The last fully completed level's move is kept. Between levels, root candidates are reordered best-first for pruning, but the final argmax still applies the legal-order tie rule by scanning in legal order with exact scores. Only the pruned bounds use the reordered sequence; the winner is recomputed as the max score with the lowest legal index.
- **Top-K (`consider`):** replies are ranked by `quick_look` or the leaf Evaluator (one cheap evaluation per reply), sorted stably, and truncated to K.
*Alternative:* call `MinimaxAgent` with a pluggable heuristic closure. Rejected because it would be the old black box with a new face, and it cannot express `eval_sum` over nested replies or top-K per level.

### D4. Alternation check as parity propagation
The validator runs a DFS from each `after_my_move`, labelling Evaluator nodes with `side_to_move ∈ {Opp, Me}`. `after_my_move.evaluator` gets `Opp`; a reply block's `evaluator` and `quick_look` inputs get the flipped side; `eval_sum` passes its side unchanged. It is an error for a `their_best_reply` to be labelled `Me`, for a `my_best_reply` to be labelled `Opp`, or for any reply block to carry both labels. The error code is `reply_alternation` (TypeScript `BuilderIssueCode` and Rust `IrError`). Both implementations share test vectors.

### D5. `me` and finished positions
`me = state.turn` at the root call of `choose_move`; it is stored in `SearchCtx` and in the Interpreter. Leaves other than `eval_game_over` and `eval_rollouts` return 0 on finished positions, so `eval_sum(game_over, …)` yields exactly ±10000/0 at terminals. This reproduces `MinimaxAgent::terminal_score` and is required for the parity test.

### D6. `eval_rollouts` reuses the flat-MC rollout primitive
`flat_mc::rollout` (a single random playout) is exposed `pub(crate)` and called N times. Only the playout primitive is shared; the argmax-over-moves logic of `best_move` is not, so the decision is still made by the visible `best_scored ← after_my_move` wiring. The value is mapped to `(wins − losses)/N`, which is affine-equivalent to flat-MC's `(wins + draws/2)/N`, so the rebuilt Flattie ranks moves identically.

### D7. IR version 3 and removal
- `IR_VERSION = 3`, `SUPPORTED_IR_VERSIONS = [1, 2, 3]`. `irNodeMinVersion` returns 3 for every new kind.
- The `Minimax`, `FlatMonteCarlo` and `WinOrBlock` variants and the `depth` limit are deleted from both languages. Deserializing an unknown `type` already yields `unknown_node`, so old JSON fails naturally and the message names the node. The builder maps it to "This block was removed (black box)".
- New limits: `points` 0–10000 (integer), `consider` 0–81, `spot` enum. `PortSpec` gains support for optional multi ports (0–8) for `priority_list.tiebreak`.
- `NodeParams` in `aiBuilder.types.ts` gains `points`, `consider` and `spot`. `ParamEditor` gets a `spot` enum control.

### D8. UI
- `PORT_INFO` gains `evaluator` (color `--rose`, circle handle) and `move_check` (color `--violet`, diamond handle, like Questions but a different color). Use existing theme tokens where available; otherwise add the two tokens in `styles/`.
- `PALETTE_GROUPS` becomes: Events, Questions, Logic, Move Checks, Actions, Deciders, Move Scorers, Evaluators, Search.
- `BLOCK_INFO` and the locale files (`en.json`, `es.json`) get entries for every new block. `BuilderGuideDiagram` and the canonical template are rebuilt without removed kinds, with a search-chain example.
- Components stay ≤ 150 lines. If `ParamEditor` grows past the limit, the enum controls are extracted.

### D9. Data purge
- **Server:** migration `2026092500000x_purge_black_box_models.sql`:
  1. `DELETE FROM public.ai_models WHERE ir_json::jsonb @? '$.nodes[*] ? (@.type == "minimax" || @.type == "flat_monte_carlo" || @.type == "win_or_block")'`. This cascades to tournament standings and entries.
  2. `CREATE OR REPLACE register_ai_model` with the same guard, raising `UNSUPPORTED_BLOCK`.
  Before applying, a read-only count and listing (name, creator, cascaded rows) is shown to the user. The user has approved the deletion; the count is a final check, not a new decision.
- **Client:** `localModelsService` gains a pure `purgeUnsupported()` step, run once on library load by the store. Entries whose `irJson` fails the TypeScript validator with `unknown_node` for a removed kind are dropped and the array is rewritten. `supabase.service.ts` maps `UNSUPPORTED_BLOCK` to a typed error.
- **Fixtures:** `dev/tournamentSeedModels.ts`, `tests/fixtures/tournament_seed_models.json`, `test-vectors/ipc/start_custom_model_session.args.json`, `tournament.rs` tests and `ipc_tests` are rewritten with glass-box equivalents: Win or Block becomes a Sieve and "Estratega Minimax" becomes a hand-built chain.

### Performance and persistence impact
- There is no store-shape change beyond `NodeParams`. The `aiBuilderStore` persistence version is bumped, and persisted canvases containing removed kinds are dropped on hydrate.
- Search runs inside the existing `spawn_blocking` session; the UI thread is unaffected. The interpreter's per-node dispatch costs are expected to be 2–4× `MinimaxAgent` per leaf. Iterative deepening keeps latency bounded, and on dense openings the chain completes fewer levels than built-in Hard.

## Risks / Trade-offs

- [Interpreted search is slower than native minimax, so a block-built Hard may reach depth 4 where the built-in Hard reaches 5 on wide boards] → Cache the leaf resolution per model, evaluate `eval_sum` children without re-dispatch overhead, and offer `consider` / `quick_look` for forward pruning. Parity tests run with generous time.
- [Pruning bugs could silently change choices] → A property test runs random positions with pruning on and off and asserts the same move (spec scenario "Pruning does not change the choice").
- [TypeScript and Rust validators drift on the alternation rule] → Shared JSON test vectors are consumed by both test suites.
- [Irreversible data deletion] → The count is shown before the migration, the migration is idempotent, and the deletion is scoped strictly to the three kinds.
- [Existing guide or tests reference removed kinds] → Search the repository for the three kind names; the remaining matches must be zero outside `openspec/changes/archive`.

## Migration Plan

1. Land the types, Rust and TypeScript changes, and fixtures behind no flag. Old models fail validation immediately.
2. Show the user the server-side count of affected `ai_models` rows and cascaded tournament rows, then apply the purge and guard migration.
3. The client purges the local library on first load.
4. Rollback: code can be reverted, but deleted rows cannot be restored. This is accepted by the user.
