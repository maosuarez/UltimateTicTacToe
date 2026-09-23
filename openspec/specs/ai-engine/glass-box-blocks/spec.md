# AI Engine — Glass-Box Blocks Specification

## Purpose

Defines the transparent ("glass-box") block set of the AI Builder: every custom model's strategy is expressed through visible evaluations, per-move checks and hand-wired search blocks, and no block embeds a hidden decision algorithm. Covers the block catalog, the semantics of every block, the wiring rules and the runtime guarantees of search blocks.

## Conventions

Unless stated otherwise, the following conventions apply to every requirement below:
- `me` is the player whose turn it is at the root decision (the model's player). Every Evaluator scores a position from `me`'s side: positive favors `me`.
- A *live* subboard is one whose `winner` is not set. A subboard's *spot* on the macroboard is `center` (index 4), `corner` (0, 2, 6, 8) or `edge` (1, 3, 5, 7).
- For a candidate move `mv` in state `s`, `s'` is the state after applying `mv`. `mv.sb` is the subboard played in and `mv.cell` is the cell, which is also the index of the subboard the opponent is sent to.
- A *finished* position is one where the game has a result (win or draw).

## Requirements

### Requirement: No Black-Box Deciders
The IR SHALL NOT contain any node kind that selects, scores or evaluates using a hidden search or decision algorithm. The node kinds `minimax`, `flat_monte_carlo` and `win_or_block` SHALL NOT exist in any accepted IR version, and validation SHALL reject a model that contains them with an "unknown or unsupported block" error.

#### Scenario: Loading a model with a removed kind
- **GIVEN** an IR JSON (any version) that contains a node of type `minimax`, `flat_monte_carlo` or `win_or_block`
- **WHEN** the builder compiler, the Rust validator or the server-side model registration validates it
- **THEN** validation fails, the model cannot be test-played, saved, registered or entered in a tournament, and the error names the offending node

#### Scenario: Existing transparent models keep their identity
- **GIVEN** a saved v1 or v2 model that uses only kinds still in the catalog
- **WHEN** it is loaded and re-serialized
- **THEN** it validates and its canonical JSON and hash are unchanged

### Requirement: IR Version 3 and New Port Types
The IR SHALL be at version 3 and SHALL accept versions 1, 2 and 3 on read. The compiler SHALL emit the lowest version that fits the graph, and a model that uses any block introduced by this capability SHALL be version 3. Besides `selector` (Decider), `scorer` (Move Scorer) and `condition` (Question), the IR SHALL define two port types:
- `evaluator` (Evaluator): a number scoring a board position from `me`'s side;
- `move_check` (Move Check): true or false about one candidate move.

#### Scenario: Version selection
- **GIVEN** a canvas that uses at least one Evaluator, search block, Move Check, new Move Scorer, new Question or the Sieve
- **WHEN** it is compiled
- **THEN** the emitted IR has `version: 3`, and a v1 or v2 IR that contains any of those kinds is rejected

#### Scenario: Type-checked wiring
- **GIVEN** an Evaluator output and a Move Check input
- **WHEN** the user tries to connect them
- **THEN** the connection is rejected as a type mismatch, both in the builder and in the Rust validator

### Requirement: Evaluator Leaves
The system SHALL provide the following Evaluator leaves. They have no inputs and one integer parameter `points` in 0–10000. Each leaf's value is `units × points`. Except for `eval_game_over` and `eval_rollouts`, every leaf SHALL return 0 on a finished position.
- `eval_game_over`: units = +1 if `me` has won, −1 if `me` has lost, 0 otherwise (draw or game still in progress). Default `points` 10000.
- `eval_boards_won`: units = subboards won by `me` − subboards won by the opponent. Drawn subboards count for neither.
- `eval_two_in_row`: over live subboards only, units = lines with exactly two `me` marks and one empty cell − lines with exactly two opponent marks and one empty cell.
- `eval_centers`: over live subboards only, units = centers held by `me` − centers held by the opponent.
- `eval_meta_lines`: over the 8 macroboard lines, units = lines with two subboards won by `me` and the third live − the same count for the opponent.
- `eval_key_boards`: units = Σ spot value of subboards won by `me` − Σ spot value of subboards won by the opponent, where center = 3, corner = 2 and edge = 1.
- `eval_tempo`: let `p` be the player to move; advantage = (1 if `p` has a free move) + (2 if `p` has a legal move that wins a subboard). Units = +advantage if `p` is `me`, −advantage otherwise.
- `eval_rollouts` (additional parameter `playouts` 1–200): plays `playouts` uniformly random games to the end from the position; units = (wins of `me` − losses of `me`) ÷ `playouts`. On a finished position, units = +1, −1 or 0 according to the result. Default `points` 100.

#### Scenario: Hard-equivalent evaluation
- **GIVEN** a non-finished position where `me` has won 2 subboards and the opponent 1, `me` has 3 open two-in-a-rows and the opponent 1 across live subboards, and `me` holds 2 live centers and the opponent 1
- **WHEN** `eval_sum(eval_game_over 10000, eval_boards_won 100, eval_two_in_row 10, eval_centers 5)` evaluates it
- **THEN** the result is 100 + 20 + 5 = 125

#### Scenario: Finished position
- **GIVEN** a position where `me` has just won the game
- **WHEN** the same `eval_sum` evaluates it
- **THEN** the result is exactly 10000, because every leaf other than `eval_game_over` returns 0 on a finished position

#### Scenario: Tempo from the mover's side
- **GIVEN** a non-finished position where the opponent is to move, has a free move and can win a subboard immediately
- **WHEN** `eval_tempo` with `points` 25 evaluates it
- **THEN** the result is −75

### Requirement: Evaluator Sum
The system SHALL provide `eval_sum`, an Evaluator with one multi-input port `evaluators` (1–8 Evaluators), whose value is the sum of its inputs' values on the same position.

#### Scenario: Summing evaluators
- **GIVEN** an `eval_sum` fed by two Evaluators that return 40 and −15 on a position
- **WHEN** it evaluates that position
- **THEN** it returns 25

### Requirement: Search Blocks
The system SHALL provide three search blocks that carry no evaluation of their own:
- `after_my_move` (output: Move Scorer; input `evaluator`: exactly 1 Evaluator). The score of candidate `mv` is the input's value on `s'`.
- `their_best_reply` (output: Evaluator; input `evaluator`: exactly 1 Evaluator; optional input `quick_look`: 0–1 Evaluator; integer parameter `consider` 0–81, where 0 means all). On a position where the opponent is to move, it returns the **minimum** of the input's value over the positions reached by the opponent's legal replies.
- `my_best_reply`: same ports and parameter; on a position where `me` is to move, it returns the **maximum** over `me`'s legal replies.

On a finished position, both reply blocks SHALL return the input's value on that position. When `consider` is K > 0, a reply block SHALL rank the replies by the `quick_look` Evaluator's value on the position after each reply, or by the chain's leaf Evaluator (see "Search Truncation") when `quick_look` is not connected. `their_best_reply` ranks ascending and `my_best_reply` ranks descending. The block then takes its minimum or maximum over the first K replies only; ties in ranking keep legal-move order.

#### Scenario: Two-ply trap avoided
- **GIVEN** three candidate moves whose worst opponent replies lead to leaf values 2, 6 and −40, while the third candidate also has a reply leading to 30
- **WHEN** `best_scored ← after_my_move ← their_best_reply ← leaf` scores them
- **THEN** the candidates score 2, 6 and −40, and the move scoring 6 is played

#### Scenario: Hard reproduced from blocks
- **GIVEN** the chain `best_scored ← after_my_move ← their_best_reply ← my_best_reply ← their_best_reply ← my_best_reply ← eval_sum(eval_game_over 10000, eval_boards_won 100, eval_two_in_row 10, eval_centers 5)` with `consider` 0 everywhere and enough time to complete
- **WHEN** it chooses a move on any position of the reference test suite
- **THEN** the chosen move has the same depth-5 minimax value as the move chosen by the built-in Hard agent's search with the same evaluation (four reply blocks after `after_my_move` = five plies)

#### Scenario: Forward pruning
- **GIVEN** a `their_best_reply` with `consider` 3 and a `quick_look` Evaluator, on a position where the opponent has 9 legal replies
- **WHEN** it is evaluated
- **THEN** only the 3 replies with the lowest `quick_look` values are searched, and the result is the minimum over those 3

### Requirement: Reply Alternation
The validator SHALL assign to every Evaluator node reachable from an `after_my_move` the side to move on the positions it evaluates. The input of `after_my_move` evaluates positions with the opponent to move; the `evaluator` and `quick_look` inputs of a reply block evaluate positions with the other side to move; `eval_sum` passes its own side to its inputs. A `their_best_reply` SHALL only be reachable with the opponent to move, and a `my_best_reply` SHALL only be reachable with `me` to move. A reply block reachable with both sides SHALL be rejected. Leaf Evaluators may be reached with any side.

#### Scenario: Correct chain
- **GIVEN** `after_my_move ← their_best_reply ← my_best_reply ← leaf`
- **WHEN** the model is validated
- **THEN** it is valid

#### Scenario: Two opponent replies in a row
- **GIVEN** `after_my_move ← their_best_reply ← their_best_reply ← leaf`
- **WHEN** the model is validated
- **THEN** validation fails with an alternation error that names the second block and explains that after the opponent's reply it is `me` who moves

#### Scenario: My reply directly after my move
- **GIVEN** `after_my_move ← my_best_reply ← leaf`
- **WHEN** the model is validated
- **THEN** validation fails with an alternation error

### Requirement: Search Truncation and Time Guarantees
Execution of a model SHALL keep the existing guarantees: a legal move is always returned, and the per-move budget is `min(deadline, 5 s)`. Search blocks SHALL be executed with iterative deepening. The *leaf Evaluator* of a reply block is the first Evaluator reached by following `evaluator` inputs through reply blocks. At deepening level L, reply blocks deeper than L levels below an `after_my_move` SHALL be replaced by their leaf Evaluator. Levels SHALL be completed in increasing order, and the move chosen at the deepest fully completed level SHALL be played. If not even level 0 (every reply block replaced by its leaf) completes, the existing random-legal-move fallback applies. The engine MAY skip branches that provably cannot change the chosen move (alpha-beta pruning), and it MAY reorder candidates between levels. Neither SHALL change the chosen move, including the tie rule that among equal scores the first move in legal-move order wins.

#### Scenario: Deep chain on the opening
- **GIVEN** a depth-5 chain with `consider` 0 and the empty initial board (81 legal moves)
- **WHEN** the model moves with a 5 s budget
- **THEN** it returns a legal move within the budget plus a small tolerance, chosen at the deepest completed level

#### Scenario: Pruning does not change the choice
- **GIVEN** any valid model and any position, with enough time to complete every level
- **WHEN** it is run with pruning enabled and with pruning disabled
- **THEN** both runs return the same move

### Requirement: Move Checks
The system SHALL provide Move Checks with no inputs, evaluated per candidate move `mv`:
- `move_wins_game`: `s'` is a finished position won by `me`.
- `move_wins_board`: `mv` wins subboard `mv.sb` for `me`.
- `move_blocks_board`: in `s`, subboard `mv.sb` has a line with two opponent marks whose empty third cell is `mv.cell`.
- `move_gives_free_move`: `s'` is not finished and the opponent has a free move in `s'`.
- `move_sends_to_board_threat`: `s'` is not finished and the opponent has a legal move in `s'` that wins a subboard.
- `move_sends_to_game_threat`: `s'` is not finished and the opponent has a legal move in `s'` that wins the game.
- `move_board_is` (parameter `spot`: center / corner / edge): the spot of `mv.sb` on the macroboard.
- `move_sends_to` (parameter `spot`): the spot of `mv.cell`, which is the subboard the opponent is sent to.

It SHALL also provide the combinators `move_all_of` and `move_any_of` (input `checks`: 1–8 Move Checks; AND / OR) and `move_not` (input `check`: exactly 1).

#### Scenario: Sending to a closed subboard
- **GIVEN** subboard 2 is already won, and `me` plays cell 2 of the active subboard without ending the game
- **WHEN** `move_gives_free_move` checks that move
- **THEN** it is true

#### Scenario: Blocking a local threat
- **GIVEN** the opponent holds cells 0 and 1 of subboard 5, cell 2 is empty, and `me` is forced into subboard 5
- **WHEN** `move_blocks_board` checks moves in subboard 5
- **THEN** it is true only for cell 2

### Requirement: New Move Scorers
The system SHALL provide the following Move Scorers, each with a `weight` parameter in the existing weight range:
- `score_if` (input `check`: exactly 1 Move Check): `weight` if the check is true for the candidate, otherwise 0.
- `squeeze`: if `s'` is finished, 0. Otherwise, let R be the opponent's legal replies in `s'`. A reply is *safe* for the opponent when, after it, `me` has no free move and no legal move that wins a subboard. Score = `weight × (1 − safe ÷ |R|)`.
- `board_value`: units = spot value of `mv.sb` (center 3, corner 2, edge 1), +2 if some macroboard line through `mv.sb` has one other subboard won by `me` and the third live, +4 if some macroboard line through `mv.sb` has both other subboards won by `me`, and +2 if some macroboard line through `mv.sb` has both other subboards won by the opponent. Score = `weight × units ÷ 10`.

#### Scenario: Zugzwang pressure
- **GIVEN** a candidate after which the opponent has 4 replies, 3 of which give `me` a free move or an immediate subboard win
- **WHEN** `squeeze` with `weight` 8 scores it
- **THEN** the score is 8 × (1 − 1/4) = 6

#### Scenario: Conditional points
- **GIVEN** `score_if(weight 5) ← move_wins_board`
- **WHEN** it scores a move that wins its subboard and a move that does not
- **THEN** they score 5 and 0

### Requirement: New Questions
The system SHALL provide the Questions `i_have_free_move` (true iff the player to move may play in any live subboard) and `can_win_board_now` (true iff some legal move wins a subboard for the player to move).

#### Scenario: Free move detection
- **GIVEN** a position where `activeSb` is unset because the previous move sent the player to a closed subboard
- **WHEN** `i_have_free_move` is evaluated
- **THEN** it is true

### Requirement: Sieve Decider
The system SHALL provide `priority_list` (Sieve), a Decider with six optional ports `rule_1` … `rule_6` (0–1 Move Check each) and an optional port `tiebreak` (0–8 Move Scorers). Starting from all legal moves, it SHALL apply the connected rules in port order. A rule that at least one current candidate passes SHALL narrow the candidates to those that pass it, and a rule that no candidate passes SHALL be skipped. The Sieve SHALL then play the candidate with the highest total `tiebreak` score, with ties going to the first move in legal-move order, or a uniformly random candidate when no tie-break is connected. A Sieve with no rules and no tie-break SHALL be valid and SHALL produce a builder warning.

#### Scenario: Win or Block rebuilt
- **GIVEN** `priority_list(rule_1: move_wins_game, rule_2: move_not ← move_sends_to_game_threat, tiebreak: prefer_center)`
- **WHEN** the model has an immediate game win available
- **THEN** it plays that move
- **AND WHEN** it has no win but some moves hand the opponent an immediate game win
- **THEN** it plays among the moves that do not, preferring centers

#### Scenario: Rule nobody passes
- **GIVEN** a Sieve whose `rule_1` is `move_wins_board` and whose `rule_2` is `move_sends_to(corner)`, on a position where no move wins a subboard
- **WHEN** it decides
- **THEN** `rule_1` is skipped, and the candidates are narrowed by `rule_2` if any move sends to a corner subboard

### Requirement: Parameter Limits
The IR limits SHALL include `points` 0–10000 (integer), `consider` 0–81 (integer) and `spot` ∈ {center, corner, edge}. The `depth` limit SHALL be removed. The existing limits for nodes (32), ids, multi-inputs (8), weight, cell, playouts and sensor value SHALL be unchanged. Optional multi-input ports SHALL accept 0–8 edges.

#### Scenario: Out-of-range points
- **GIVEN** an `eval_boards_won` with `points` 20000
- **WHEN** the model is validated
- **THEN** it fails with `param_out_of_range` on that node
