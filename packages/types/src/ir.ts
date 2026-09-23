// JSON Intermediate Representation (IR) for custom AI models built in the
// visual AI Builder. Mirrors the Rust types in
// apps/desktop/src-tauri/src/agents/ir.rs — keep both in sync.
// See openspec/changes/ai-engineer-mvp (design.md, Decision 2) and
// openspec/changes/ai-visual-builder (IR v2: sensors, boolean logic,
// if/then/else and explicit play actions) and
// openspec/changes/ai-builder-glass-box-strategy (IR v3: evaluators, hand-wired
// search blocks, move checks, the Sieve; black-box deciders removed).
//
// The IR is a small DAG: `nodes` (one output port each, zero or more typed
// input ports) wired by `edges`, plus a `root` node that must output a
// 'selector' (something that picks a move). It carries no layout data, so the
// same model always serializes to the same JSON.
//
// Versioning: v1, v2 and v3 models are accepted on read (existing saved
// models are hashed and must keep validating). The compiler must emit the
// lowest version that fits the graph (see `irNodeMinVersion`), so the
// canonical JSON (and therefore the hash) of pre-existing models stays
// byte-identical. A model that contains a node kind newer than its version is
// invalid (`unsupported_node_kind`). The black-box kinds `minimax`,
// `flat_monte_carlo` and `win_or_block` no longer exist in any version: a
// model containing them fails with `unknown_node`.

/** Current IR schema version. Bump on any breaking change to this file. */
export const IR_VERSION = 3 as const;

/** IR versions accepted on read. Validate membership here, not equality with IR_VERSION. */
export const SUPPORTED_IR_VERSIONS = [1, 2, 3] as const;

/** Bounds enforced by the Rust validator; the builder must respect them too. */
export const IR_LIMITS = {
  maxNodes: 32,
  maxIdLength: 64,
  /** Max edges into one multi-input port (e.g. `best_scored.scorers`). */
  maxMultiInputs: 8,
  /** Inclusive integer. `eval_rollouts.playouts`. */
  playouts: { min: 1, max: 200 },
  /** Inclusive. Applies to every scorer `weight`. */
  weight: { min: 0, max: 10 },
  /** Inclusive integer. A flat-board cell index (0-8), e.g. `cell_is_empty.cell`. */
  cell: { min: 0, max: 8 },
  /** Inclusive integer. The right-hand side of a `count_check` comparison. */
  sensorValue: { min: 0, max: 81 },
  /** Inclusive integer. Applies to every Evaluator leaf's `points`. */
  points: { min: 0, max: 10000 },
  /** Inclusive integer. Top-K of a reply block; 0 means every reply. */
  consider: { min: 0, max: 81 },
} as const;

/** Kinds removed from every IR version (black-box deciders). Loading one fails with `unknown_node`. */
export const REMOVED_IR_NODE_KINDS = ['minimax', 'flat_monte_carlo', 'win_or_block'] as const;

// ─── Authorship ──────────────────────────────────────────────────────────────

/** Injected at save time from the active Supabase session. */
export interface IrSignedBy {
  user_id: string;
  display_name: string;
}

// ─── Ports ───────────────────────────────────────────────────────────────────

/**
 * - `selector`: picks a move for the current game state. Friendly name "Decider".
 * - `scorer`: rates a candidate move (higher is better); consumed by
 *   `best_scored` and `priority_list.tiebreak`. Friendly name "Move Scorer".
 * - `condition`: yields true/false about the position. Friendly name "Question".
 * - `evaluator`: scores a board position from the model's side (positive
 *   favors the model). Friendly name "Evaluator".
 * - `move_check`: yields true/false about one candidate move. Friendly name "Move Check".
 */
export type IrPortType = 'selector' | 'scorer' | 'condition' | 'evaluator' | 'move_check';

export interface IrPortSpec {
  name: string;
  type: IrPortType;
  /** true: accepts up to IR_LIMITS.maxMultiInputs edges; false: at most one. */
  multi: boolean;
  /**
   * The port accepts zero edges: 0..=1 for a single port, 0..=maxMultiInputs
   * for a multi port. Required ports need at least one edge.
   */
  optional?: boolean;
}

// ─── Nodes ───────────────────────────────────────────────────────────────────

type IrNodeBase<T extends string> = { id: string; type: T };

// Selectors (output: 'selector')

/** Uniformly random legal move. */
export type RandomMoveNode = IrNodeBase<'random_move'>;
/** Play the legal move with the highest weighted sum of the `scorers` inputs. */
export type BestScoredNode = IrNodeBase<'best_scored'>;

// Scorers (output: 'scorer'); `weight` within IR_LIMITS.weight

export type PreferCenterNode = IrNodeBase<'prefer_center'> & { weight: number };
export type PreferCornerNode = IrNodeBase<'prefer_corner'> & { weight: number };
/** Adds random jitter to a move's score; adds variety between models. */
export type RandomNoiseNode = IrNodeBase<'random_noise'> & { weight: number };

// Sensors (v2; output: 'condition', no inputs)

/** true iff some legal move has `mv.cell == cell` (IR_LIMITS.cell). */
export type CellIsEmptyNode = IrNodeBase<'cell_is_empty'> & { cell: number };
/** true iff `counter(state) <comparison> value` (IR_LIMITS.sensorValue). See IrCounter for counter semantics. */
export type CountCheckNode = IrNodeBase<'count_check'> & {
  counter: IrCounter;
  comparison: IrComparison;
  value: number;
};
/** true iff some legal move wins the whole game for the side to move. */
export type CanWinNowNode = IrNodeBase<'can_win_now'>;
/** true iff, after some legal move of ours, the opponent would have a move that wins the whole game. */
export type OpponentCanWinNowNode = IrNodeBase<'opponent_can_win_now'>;

// Logic (v2; output: 'condition')

/** AND over all `conditions` inputs. */
export type AllOfNode = IrNodeBase<'all_of'>;
/** OR over all `conditions` inputs. */
export type AnyOfNode = IrNodeBase<'any_of'>;
/** Negation of the `condition` input. */
export type NotThisNode = IrNodeBase<'not_this'>;

// Rule (v2; output: 'selector')

/**
 * Evaluates `test`; on true follows `then`; on false follows `otherwise`
 * when connected, otherwise falls back to a uniformly random legal move.
 */
export type IfThenElseNode = IrNodeBase<'if_then_else'>;

// Actions (v2; output: 'selector', no inputs)

/** A legal move with `cell == 4`; if none, a random legal move. */
export type PlayCenterNode = IrNodeBase<'play_center'>;
/** A legal move with `cell` in {0,2,6,8}; if none, a random legal move. */
export type PlayCornerNode = IrNodeBase<'play_corner'>;
/** A legal move with `mv.cell == cell` (IR_LIMITS.cell); if none, a random legal move. */
export type PlayCellNode = IrNodeBase<'play_cell'> & { cell: number };

// ─── IR v3: glass-box blocks ─────────────────────────────────────────────────
// `me` is the player to move at the root decision. See
// openspec/specs/ai-engine/glass-box-blocks/spec.md for exact semantics.

/** Where a sub-board sits on the macroboard: center (4), corner (0,2,6,8) or edge (1,3,5,7). */
export type IrSpot = 'center' | 'corner' | 'edge';

// Evaluator leaves (output: 'evaluator', no inputs); `points` within IR_LIMITS.points.

/** +points if `me` won the game, -points if lost, 0 otherwise. */
export type EvalGameOverNode = IrNodeBase<'eval_game_over'> & { points: number };
/** (sub-boards won by me - by the opponent) x points. */
export type EvalBoardsWonNode = IrNodeBase<'eval_boards_won'> & { points: number };
/** (open two-in-a-rows of me - of the opponent, live sub-boards) x points. */
export type EvalTwoInRowNode = IrNodeBase<'eval_two_in_row'> & { points: number };
/** (live centers held by me - by the opponent) x points. */
export type EvalCentersNode = IrNodeBase<'eval_centers'> & { points: number };
/** (macro lines with two won by me and the third live - same for the opponent) x points. */
export type EvalMetaLinesNode = IrNodeBase<'eval_meta_lines'> & { points: number };
/** (spot value of sub-boards won by me - by the opponent; center 3, corner 2, edge 1) x points. */
export type EvalKeyBoardsNode = IrNodeBase<'eval_key_boards'> & { points: number };
/** (free move: 1, sub-board win available: 2) for the player to move, signed from me's side, x points. */
export type EvalTempoNode = IrNodeBase<'eval_tempo'> & { points: number };
/** (wins - losses of me) / playouts over `playouts` random games (IR_LIMITS.playouts), x points. */
export type EvalRolloutsNode = IrNodeBase<'eval_rollouts'> & { points: number; playouts: number };
/** Sum of the `evaluators` inputs. */
export type EvalSumNode = IrNodeBase<'eval_sum'>;

// Search (no strategy of their own)

/** Move Scorer: the `evaluator` input's value on the position after the candidate move. */
export type AfterMyMoveNode = IrNodeBase<'after_my_move'>;
/** Evaluator: min over the opponent's replies (top `consider` by `quick_look`, 0 = all). */
export type TheirBestReplyNode = IrNodeBase<'their_best_reply'> & { consider: number };
/** Evaluator: max over my replies (top `consider` by `quick_look`, 0 = all). */
export type MyBestReplyNode = IrNodeBase<'my_best_reply'> & { consider: number };

// Move Checks (output: 'move_check')

export type MoveWinsGameNode = IrNodeBase<'move_wins_game'>;
export type MoveWinsBoardNode = IrNodeBase<'move_wins_board'>;
export type MoveBlocksBoardNode = IrNodeBase<'move_blocks_board'>;
export type MoveGivesFreeMoveNode = IrNodeBase<'move_gives_free_move'>;
export type MoveSendsToBoardThreatNode = IrNodeBase<'move_sends_to_board_threat'>;
export type MoveSendsToGameThreatNode = IrNodeBase<'move_sends_to_game_threat'>;
/** The spot of the sub-board the move is played in. */
export type MoveBoardIsNode = IrNodeBase<'move_board_is'> & { spot: IrSpot };
/** The spot of the sub-board the opponent is sent to (the move's cell). */
export type MoveSendsToNode = IrNodeBase<'move_sends_to'> & { spot: IrSpot };
/** AND over the `checks` inputs. */
export type MoveAllOfNode = IrNodeBase<'move_all_of'>;
/** OR over the `checks` inputs. */
export type MoveAnyOfNode = IrNodeBase<'move_any_of'>;
/** Negation of the `check` input. */
export type MoveNotNode = IrNodeBase<'move_not'>;

// Move Scorers (output: 'scorer'); `weight` within IR_LIMITS.weight

/** `weight` when the `check` input is true for the move, else 0. */
export type ScoreIfNode = IrNodeBase<'score_if'> & { weight: number };
/** weight x (1 - safe replies / replies): zugzwang pressure on the opponent. */
export type SqueezeNode = IrNodeBase<'squeeze'> & { weight: number };
/** weight x meta-board value of the entered sub-board / 10. */
export type BoardValueNode = IrNodeBase<'board_value'> & { weight: number };

// Questions (output: 'condition', no inputs)

/** The player to move may play in any live sub-board. */
export type IHaveFreeMoveNode = IrNodeBase<'i_have_free_move'>;
/** Some legal move wins a sub-board for the player to move. */
export type CanWinBoardNowNode = IrNodeBase<'can_win_board_now'>;

// Decider

/**
 * Sieve: narrows the legal moves by `rule_1`..`rule_6` in order (a rule no
 * candidate passes is skipped), then plays the best `tiebreak` total (first in
 * legal order on ties), or a random candidate when no tie-break is connected.
 */
export type PriorityListNode = IrNodeBase<'priority_list'>;

/**
 * What a `count_check` counts. `me = state.turn`, `opp = me.opponent()`.
 *
 * - `moves_played` — total non-empty cells across all 9 sub-boards.
 * - `my_sub_boards` / `opponent_sub_boards` — sub-boards whose `winner` is
 *   `me` / `opp` (a `draw` counts for neither).
 * - `my_marks_in_board` / `opponent_marks_in_board` / `empty_cells_in_board` —
 *   counted over the active sub-board when `state.active_sb` is `Some(i)`;
 *   over all 81 cells when it is `None` (free choice).
 */
export type IrCounter =
  | 'my_marks_in_board'
  | 'opponent_marks_in_board'
  | 'empty_cells_in_board'
  | 'moves_played'
  | 'my_sub_boards'
  | 'opponent_sub_boards';

/** Integer comparison of a counter's value against `count_check.value`. */
export type IrComparison = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte';

export type IrNode =
  | RandomMoveNode
  | BestScoredNode
  | PreferCenterNode
  | PreferCornerNode
  | RandomNoiseNode
  | CellIsEmptyNode
  | CountCheckNode
  | CanWinNowNode
  | OpponentCanWinNowNode
  | AllOfNode
  | AnyOfNode
  | NotThisNode
  | IfThenElseNode
  | PlayCenterNode
  | PlayCornerNode
  | PlayCellNode
  | EvalGameOverNode
  | EvalBoardsWonNode
  | EvalTwoInRowNode
  | EvalCentersNode
  | EvalMetaLinesNode
  | EvalKeyBoardsNode
  | EvalTempoNode
  | EvalRolloutsNode
  | EvalSumNode
  | AfterMyMoveNode
  | TheirBestReplyNode
  | MyBestReplyNode
  | MoveWinsGameNode
  | MoveWinsBoardNode
  | MoveBlocksBoardNode
  | MoveGivesFreeMoveNode
  | MoveSendsToBoardThreatNode
  | MoveSendsToGameThreatNode
  | MoveBoardIsNode
  | MoveSendsToNode
  | MoveAllOfNode
  | MoveAnyOfNode
  | MoveNotNode
  | ScoreIfNode
  | SqueezeNode
  | BoardValueNode
  | IHaveFreeMoveNode
  | CanWinBoardNowNode
  | PriorityListNode;

export type IrNodeType = IrNode['type'];

const REPLY_INPUTS: readonly IrPortSpec[] = [
  { name: 'evaluator', type: 'evaluator', multi: false },
  { name: 'quick_look', type: 'evaluator', multi: false, optional: true },
];

const SIEVE_INPUTS: readonly IrPortSpec[] = [
  ...[1, 2, 3, 4, 5, 6].map((i): IrPortSpec => ({ name: `rule_${i}`, type: 'move_check', multi: false, optional: true })),
  { name: 'tiebreak', type: 'scorer', multi: true, optional: true },
];

/** Output type and input ports of every node type. Source of truth for connection validation. */
export const IR_NODE_SPECS: Record<IrNodeType, { output: IrPortType; inputs: readonly IrPortSpec[] }> = {
  random_move: { output: 'selector', inputs: [] },
  best_scored: { output: 'selector', inputs: [{ name: 'scorers', type: 'scorer', multi: true }] },
  prefer_center: { output: 'scorer', inputs: [] },
  prefer_corner: { output: 'scorer', inputs: [] },
  random_noise: { output: 'scorer', inputs: [] },
  cell_is_empty: { output: 'condition', inputs: [] },
  count_check: { output: 'condition', inputs: [] },
  can_win_now: { output: 'condition', inputs: [] },
  opponent_can_win_now: { output: 'condition', inputs: [] },
  all_of: { output: 'condition', inputs: [{ name: 'conditions', type: 'condition', multi: true }] },
  any_of: { output: 'condition', inputs: [{ name: 'conditions', type: 'condition', multi: true }] },
  not_this: { output: 'condition', inputs: [{ name: 'condition', type: 'condition', multi: false }] },
  if_then_else: {
    output: 'selector',
    inputs: [
      { name: 'test', type: 'condition', multi: false },
      { name: 'then', type: 'selector', multi: false },
      { name: 'otherwise', type: 'selector', multi: false, optional: true },
    ],
  },
  play_center: { output: 'selector', inputs: [] },
  play_corner: { output: 'selector', inputs: [] },
  play_cell: { output: 'selector', inputs: [] },
  eval_game_over: { output: 'evaluator', inputs: [] },
  eval_boards_won: { output: 'evaluator', inputs: [] },
  eval_two_in_row: { output: 'evaluator', inputs: [] },
  eval_centers: { output: 'evaluator', inputs: [] },
  eval_meta_lines: { output: 'evaluator', inputs: [] },
  eval_key_boards: { output: 'evaluator', inputs: [] },
  eval_tempo: { output: 'evaluator', inputs: [] },
  eval_rollouts: { output: 'evaluator', inputs: [] },
  eval_sum: { output: 'evaluator', inputs: [{ name: 'evaluators', type: 'evaluator', multi: true }] },
  after_my_move: { output: 'scorer', inputs: [{ name: 'evaluator', type: 'evaluator', multi: false }] },
  their_best_reply: { output: 'evaluator', inputs: REPLY_INPUTS },
  my_best_reply: { output: 'evaluator', inputs: REPLY_INPUTS },
  move_wins_game: { output: 'move_check', inputs: [] },
  move_wins_board: { output: 'move_check', inputs: [] },
  move_blocks_board: { output: 'move_check', inputs: [] },
  move_gives_free_move: { output: 'move_check', inputs: [] },
  move_sends_to_board_threat: { output: 'move_check', inputs: [] },
  move_sends_to_game_threat: { output: 'move_check', inputs: [] },
  move_board_is: { output: 'move_check', inputs: [] },
  move_sends_to: { output: 'move_check', inputs: [] },
  move_all_of: { output: 'move_check', inputs: [{ name: 'checks', type: 'move_check', multi: true }] },
  move_any_of: { output: 'move_check', inputs: [{ name: 'checks', type: 'move_check', multi: true }] },
  move_not: { output: 'move_check', inputs: [{ name: 'check', type: 'move_check', multi: false }] },
  score_if: { output: 'scorer', inputs: [{ name: 'check', type: 'move_check', multi: false }] },
  squeeze: { output: 'scorer', inputs: [] },
  board_value: { output: 'scorer', inputs: [] },
  i_have_free_move: { output: 'condition', inputs: [] },
  can_win_board_now: { output: 'condition', inputs: [] },
  priority_list: { output: 'selector', inputs: SIEVE_INPUTS },
};

/** The two reply (search) blocks. Their chain must alternate (`reply_alternation`). */
export const IR_REPLY_NODE_KINDS = ['their_best_reply', 'my_best_reply'] as const;

/** v1 node kinds are the rest; these need IR_VERSION 2. */
const V2_ONLY_NODE_KINDS: ReadonlySet<IrNodeType> = new Set<IrNodeType>([
  'cell_is_empty',
  'count_check',
  'can_win_now',
  'opponent_can_win_now',
  'all_of',
  'any_of',
  'not_this',
  'if_then_else',
  'play_center',
  'play_corner',
  'play_cell',
]);

const V1_NODE_KINDS: ReadonlySet<IrNodeType> = new Set<IrNodeType>([
  'random_move',
  'best_scored',
  'prefer_center',
  'prefer_corner',
  'random_noise',
]);

/** Lowest IR_VERSION that supports a node kind. Mirrors Rust `IrNodeKind::min_version()`. */
export function irNodeMinVersion(type: IrNodeType): 1 | 2 | 3 {
  if (V1_NODE_KINDS.has(type)) return 1;
  return V2_ONLY_NODE_KINDS.has(type) ? 2 : 3;
}

/** True for a string that names a node kind of the current catalog. */
export function isIrNodeType(type: unknown): type is IrNodeType {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(IR_NODE_SPECS, type);
}

// ─── Model ───────────────────────────────────────────────────────────────────

/** Connects the output of node `from` to input port `to_port` of node `to`. */
export interface IrEdge {
  from: string;
  to: string;
  to_port: string;
}

export interface IrModel {
  version: (typeof SUPPORTED_IR_VERSIONS)[number];
  name: string;
  /** null until the model is saved (test-play IR is unsigned). */
  signed_by: IrSignedBy | null;
  /** Id of the node whose output is the model's move selector. Must output 'selector'. */
  root: string;
  nodes: IrNode[];
  edges: IrEdge[];
}
