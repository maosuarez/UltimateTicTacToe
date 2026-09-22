// JSON Intermediate Representation (IR) for custom AI models built in the
// visual AI Builder. Mirrors the Rust types in
// apps/desktop/src-tauri/src/agents/ir.rs — keep both in sync.
// See openspec/changes/ai-engineer-mvp (design.md, Decision 2) and
// openspec/changes/ai-visual-builder (IR v2: sensors, boolean logic,
// if/then/else and explicit play actions).
//
// The IR is a small DAG: `nodes` (one output port each, zero or more typed
// input ports) wired by `edges`, plus a `root` node that must output a
// 'selector' (something that picks a move). It carries no layout data, so the
// same model always serializes to the same JSON.
//
// Versioning: both v1 and v2 models are accepted on read (existing saved
// models are hashed and must keep validating). The compiler must emit the
// lowest version that fits the graph — version 1 when every node kind is a
// v1 kind, version 2 as soon as any v2 kind is used — so the canonical JSON
// (and therefore the hash) of pre-existing models stays byte-identical. A v1
// model that contains a v2 node kind is invalid (`unsupported_node_kind`).

/** Current IR schema version. Bump on any breaking change to this file. */
export const IR_VERSION = 2 as const;

/** IR versions accepted on read. Validate membership here, not equality with IR_VERSION. */
export const SUPPORTED_IR_VERSIONS = [1, 2] as const;

/** Bounds enforced by the Rust validator; the builder must respect them too. */
export const IR_LIMITS = {
  maxNodes: 32,
  maxIdLength: 64,
  /** Max edges into one multi-input port (e.g. `best_scored.scorers`). */
  maxMultiInputs: 8,
  depth: { min: 1, max: 5 },
  playouts: { min: 1, max: 200 },
  /** Inclusive. Applies to every scorer `weight`. */
  weight: { min: 0, max: 10 },
  /** Inclusive integer. A flat-board cell index (0-8), e.g. `cell_is_empty.cell`. */
  cell: { min: 0, max: 8 },
  /** Inclusive integer. The right-hand side of a `count_check` comparison. */
  sensorValue: { min: 0, max: 81 },
} as const;

// ─── Authorship ──────────────────────────────────────────────────────────────

/** Injected at save time from the active Supabase session. */
export interface IrSignedBy {
  user_id: string;
  display_name: string;
}

// ─── Ports ───────────────────────────────────────────────────────────────────

/**
 * - `selector`: picks a move for the current game state. Friendly name "Decider".
 * - `scorer`: rates a candidate move (higher is better); only consumable by
 *   a `best_scored` selector. Friendly name "Scorer".
 * - `condition`: yields true/false. Friendly name "Question".
 */
export type IrPortType = 'selector' | 'scorer' | 'condition';

export interface IrPortSpec {
  name: string;
  type: IrPortType;
  /** true: accepts 1..=IR_LIMITS.maxMultiInputs edges; false: exactly one (unless optional). */
  multi: boolean;
  /**
   * Only meaningful when `multi` is false: the port accepts 0 or 1 edge
   * instead of exactly 1. Not used together with `multi: true`.
   */
  optional?: boolean;
}

// ─── Nodes ───────────────────────────────────────────────────────────────────

type IrNodeBase<T extends string> = { id: string; type: T };

// Selectors (output: 'selector')

/** Uniformly random legal move. */
export type RandomMoveNode = IrNodeBase<'random_move'>;
/** Alpha-beta minimax, `depth` plies (IR_LIMITS.depth). */
export type MinimaxNode = IrNodeBase<'minimax'> & { depth: number };
/** Flat Monte Carlo, `playouts` random rollouts per candidate move (IR_LIMITS.playouts). */
export type FlatMonteCarloNode = IrNodeBase<'flat_monte_carlo'> & { playouts: number };
/** Take an immediate win, else block the opponent's, else defer to input `fallback`. */
export type WinOrBlockNode = IrNodeBase<'win_or_block'>;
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
  | MinimaxNode
  | FlatMonteCarloNode
  | WinOrBlockNode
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
  | PlayCellNode;

export type IrNodeType = IrNode['type'];

/** Output type and input ports of every node type. Source of truth for connection validation. */
export const IR_NODE_SPECS: Record<IrNodeType, { output: IrPortType; inputs: readonly IrPortSpec[] }> = {
  random_move: { output: 'selector', inputs: [] },
  minimax: { output: 'selector', inputs: [] },
  flat_monte_carlo: { output: 'selector', inputs: [] },
  win_or_block: { output: 'selector', inputs: [{ name: 'fallback', type: 'selector', multi: false }] },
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
};

/** v1 node kinds — everything else requires IR_VERSION 2. */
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

/** Lowest IR_VERSION that supports a node kind. Mirrors Rust `IrNodeKind::min_version()`. */
export function irNodeMinVersion(type: IrNodeType): 1 | 2 {
  return V2_ONLY_NODE_KINDS.has(type) ? 2 : 1;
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
