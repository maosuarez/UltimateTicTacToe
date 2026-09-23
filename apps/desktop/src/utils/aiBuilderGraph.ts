// aiBuilderGraph.ts — pure helpers over the builder canvas graph: port lookup,
// parameter defaults/clamping, the initial graph and IR -> graph loading.

import { IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { IrEdge, IrModel, IrNode, IrNodeType, IrPortSpec, IrPortType } from '@ultimate-tricki/types';
import type {
  BuilderEdge,
  BuilderGraph,
  BuilderNode,
  BuilderNodeKind,
  BuilderPosition,
  NodeParams,
  ParamKey,
} from '@/types/aiBuilder.types';
import { BLOCK_INFO } from '@/config/aiBlocks';

/**
 * The "Model Output" terminal node is canvas-only (not part of the IR). The
 * decider wired into its `model` port becomes the IR `root`.
 */
export const OUTPUT_NODE_ID = 'model_output';
export const OUTPUT_PORT = 'model';
export const DEFAULT_MODEL_NAME = 'My AI';
export const MODEL_NAME_MAX = 40;

const OUTPUT_INPUTS: readonly IrPortSpec[] = [{ name: OUTPUT_PORT, type: 'selector', multi: false }];

export function getInputPorts(kind: BuilderNodeKind): readonly IrPortSpec[] {
  return kind === 'model_output' ? OUTPUT_INPUTS : IR_NODE_SPECS[kind].inputs;
}

/** null for the Model Output node, which has no output port. */
export function getOutputType(kind: BuilderNodeKind): IrPortType | null {
  return kind === 'model_output' ? null : IR_NODE_SPECS[kind].output;
}

export function edgeId(source: string, target: string, port: string): string {
  return `${source}->${target}.${port}`;
}

// ─── Parameters ──────────────────────────────────────────────────────────────

const DEFAULT_PARAMS: Record<IrNodeType, NodeParams> = {
  random_move: {},
  best_scored: {},
  prefer_center: { weight: 5 },
  prefer_corner: { weight: 5 },
  random_noise: { weight: 2 },
  cell_is_empty: { cell: 4 },
  count_check: { counter: 'empty_cells_in_board', comparison: 'gte', value: 1 },
  can_win_now: {},
  opponent_can_win_now: {},
  all_of: {},
  any_of: {},
  not_this: {},
  if_then_else: {},
  play_center: {},
  play_corner: {},
  play_cell: { cell: 4 },
  i_have_free_move: {},
  can_win_board_now: {},
  priority_list: {},
  eval_game_over: { points: 10000 },
  eval_boards_won: { points: 100 },
  eval_two_in_row: { points: 10 },
  eval_centers: { points: 5 },
  eval_meta_lines: { points: 50 },
  eval_key_boards: { points: 20 },
  eval_tempo: { points: 10 },
  eval_rollouts: { points: 100, playouts: 20 },
  eval_sum: {},
  after_my_move: {},
  their_best_reply: { consider: 0 },
  my_best_reply: { consider: 0 },
  move_wins_game: {},
  move_wins_board: {},
  move_blocks_board: {},
  move_gives_free_move: {},
  move_sends_to_board_threat: {},
  move_sends_to_game_threat: {},
  move_board_is: { spot: 'center' },
  move_sends_to: { spot: 'corner' },
  move_all_of: {},
  move_any_of: {},
  move_not: {},
  score_if: { weight: 5 },
  squeeze: { weight: 5 },
  board_value: { weight: 5 },
};

export function defaultParams(type: IrNodeType): NodeParams {
  return { ...DEFAULT_PARAMS[type] };
}

/**
 * Clamps/validates `value` against the block's param spec: numeric params are
 * rounded (for integer-step params) and clamped to their min/max (NaN falls
 * back to the minimum); enum params (`counter`, `comparison`, `spot`) are checked
 * against their allowed options, falling back to the block's default on an
 * unknown value. Returns `value` unchanged when `type` has no such param.
 */
export function clampParam(type: IrNodeType, key: ParamKey, value: number | string): number | string {
  const spec = BLOCK_INFO[type].params.find((p) => p.key === key);
  if (!spec) return value;

  if (spec.kind === 'number') {
    const numeric = typeof value === 'number' ? value : Number(value);
    if (Number.isNaN(numeric)) return spec.min;
    const stepped = spec.step === 1 ? Math.round(numeric) : numeric;
    return Math.min(spec.max, Math.max(spec.min, stepped));
  }

  const options: ReadonlyArray<{ value: string; label: string }> = spec.options;
  if (options.some((o) => o.value === value)) return value;
  const fallback = DEFAULT_PARAMS[type][key];
  return typeof fallback === 'string' ? fallback : options[0].value;
}

// ─── Graph construction ──────────────────────────────────────────────────────

const OUTPUT_POSITION = { x: 560, y: 160 } as const;

function outputNode(y: number = OUTPUT_POSITION.y): BuilderNode {
  return { id: OUTPUT_NODE_ID, kind: 'model_output', position: { x: OUTPUT_POSITION.x, y }, params: {} };
}

export function createInitialGraph(): BuilderGraph {
  return { nodes: [outputNode()], edges: [] };
}

function paramsFromIr(node: IrNode): NodeParams {
  switch (node.type) {
    case 'prefer_center':
    case 'prefer_corner':
    case 'random_noise':
    case 'score_if':
    case 'squeeze':
    case 'board_value':
      return { weight: node.weight };
    case 'eval_game_over':
    case 'eval_boards_won':
    case 'eval_two_in_row':
    case 'eval_centers':
    case 'eval_meta_lines':
    case 'eval_key_boards':
    case 'eval_tempo':
      return { points: node.points };
    case 'eval_rollouts':
      return { points: node.points, playouts: node.playouts };
    case 'their_best_reply':
    case 'my_best_reply':
      return { consider: node.consider };
    case 'move_board_is':
    case 'move_sends_to':
      return { spot: node.spot };
    case 'cell_is_empty':
    case 'play_cell':
      return { cell: node.cell };
    case 'count_check':
      return { counter: node.counter, comparison: node.comparison, value: node.value };
    default:
      return {};
  }
}

const COLUMN_WIDTH = 310;
const ROW_HEIGHT = 260;

/**
 * Builds a canvas graph from an IR model. The IR has no layout data, so blocks
 * are laid out in columns by distance from the root (root rightmost).
 */
export function irToBuilderGraph(ir: IrModel): BuilderGraph {
  const level = new Map<string, number>([[ir.root, 0]]);
  for (let pass = 0; pass < ir.nodes.length; pass++) {
    for (const edge of ir.edges) {
      const target = level.get(edge.to);
      if (target !== undefined && target + 1 > (level.get(edge.from) ?? -1)) {
        level.set(edge.from, target + 1);
      }
    }
  }
  const deepest = Math.max(0, ...level.values());

  const rowsUsed = new Map<number, number>();
  const nodes: BuilderNode[] = ir.nodes.map((node) => {
    const col = level.get(node.id) ?? deepest + 1;
    const row = rowsUsed.get(col) ?? 0;
    rowsUsed.set(col, row + 1);
    return {
      id: node.id,
      kind: node.type,
      position: { x: OUTPUT_POSITION.x - (col + 1) * COLUMN_WIDTH, y: row * ROW_HEIGHT },
      params: paramsFromIr(node),
    };
  });

  const edges: BuilderEdge[] = ir.edges.map((e) => ({
    id: edgeId(e.from, e.to, e.to_port),
    source: e.from,
    target: e.to,
    targetHandle: e.to_port,
  }));
  edges.push({
    id: edgeId(ir.root, OUTPUT_NODE_ID, OUTPUT_PORT),
    source: ir.root,
    target: OUTPUT_NODE_ID,
    targetHandle: OUTPUT_PORT,
  });

  const rootRow = nodes.find((n) => n.id === ir.root)?.position.y ?? OUTPUT_POSITION.y;
  return { nodes: [...nodes, outputNode(rootRow)], edges };
}

// ─── Demo template ───────────────────────────────────────────────────────────

export const DEMO_MODEL_NAME = 'Smart Heuristic';

/**
 * Canonical example shown in the builder guide, built only from glass-box
 * blocks: a Sieve that takes an immediate game win (rule 1), then keeps the
 * moves that do not hand the opponent one (rule 2), and breaks ties with
 * Center, Corner and a little Luck. Nodes and edges are in canonical order.
 */
export function createDemoModel(name: string = DEMO_MODEL_NAME): IrModel {
  return {
    version: 3,
    name,
    signed_by: null,
    root: 'priority_list_1',
    nodes: [
      { id: 'move_not_1', type: 'move_not' },
      { id: 'move_sends_to_game_threat_1', type: 'move_sends_to_game_threat' },
      { id: 'move_wins_game_1', type: 'move_wins_game' },
      { id: 'prefer_center_1', type: 'prefer_center', weight: 5 },
      { id: 'prefer_corner_1', type: 'prefer_corner', weight: 3 },
      { id: 'priority_list_1', type: 'priority_list' },
      { id: 'random_noise_1', type: 'random_noise', weight: 1 },
    ],
    edges: [
      { from: 'move_not_1', to: 'priority_list_1', to_port: 'rule_2' },
      { from: 'move_sends_to_game_threat_1', to: 'move_not_1', to_port: 'check' },
      { from: 'move_wins_game_1', to: 'priority_list_1', to_port: 'rule_1' },
      { from: 'prefer_center_1', to: 'priority_list_1', to_port: 'tiebreak' },
      { from: 'prefer_corner_1', to: 'priority_list_1', to_port: 'tiebreak' },
      { from: 'random_noise_1', to: 'priority_list_1', to_port: 'tiebreak' },
    ],
  };
}

/**
 * Hand-built look-ahead from the guide's search section: After My Move over
 * alternating Their / My Best Reply blocks over the Hard evaluation
 * (`replies` reply blocks, so `replies + 1` moves ahead). With 4 replies it
 * searches like the built-in Hard opponent.
 */
export function createSearchDemoModel(name: string, replies = 2): IrModel {
  const leaves: IrNode[] = [
    { id: 'eval_boards_won_1', type: 'eval_boards_won', points: 100 },
    { id: 'eval_centers_1', type: 'eval_centers', points: 5 },
    { id: 'eval_game_over_1', type: 'eval_game_over', points: 10000 },
    { id: 'eval_two_in_row_1', type: 'eval_two_in_row', points: 10 },
  ];
  const replyNodes: IrNode[] = Array.from({ length: replies }, (_, i): IrNode =>
    i % 2 === 0
      ? { id: `reply_${i + 1}`, type: 'their_best_reply', consider: 0 }
      : { id: `reply_${i + 1}`, type: 'my_best_reply', consider: 0 },
  );
  const chain = ['after_my_move_1', ...replyNodes.map((n) => n.id), 'eval_sum_1'];
  const nodes: IrNode[] = [
    { id: 'after_my_move_1', type: 'after_my_move' },
    { id: 'best_scored_1', type: 'best_scored' },
    ...leaves,
    { id: 'eval_sum_1', type: 'eval_sum' },
    ...replyNodes,
  ];
  const edges: IrEdge[] = [
    { from: 'after_my_move_1', to: 'best_scored_1', to_port: 'scorers' },
    ...leaves.map((l): IrEdge => ({ from: l.id, to: 'eval_sum_1', to_port: 'evaluators' })),
    ...chain.slice(1).map((from, i): IrEdge => ({ from, to: chain[i], to_port: 'evaluator' })),
  ];
  const byId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const edgeOrder = (a: IrEdge, b: IrEdge): number =>
    a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : a.to > b.to ? 1 : 0;
  return {
    version: 3,
    name,
    signed_by: null,
    root: 'best_scored_1',
    nodes: nodes.sort(byId),
    edges: edges.sort(edgeOrder),
  };
}

export interface FlowArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

const FALLBACK_NODE_SIZE = { width: 230, height: 170 } as const;
const PLACEMENT_MARGIN = 16;

/**
 * First spot (scanning left-to-right, top-to-bottom) inside `area` where a new
 * block would not overlap an existing one. Falls back to a cascade from the
 * area's top-left corner when the area is full.
 */
export function findFreePosition(nodes: readonly BuilderNode[], area: FlowArea): BuilderPosition {
  const { width: w, height: h } = FALLBACK_NODE_SIZE;
  const overlaps = (x: number, y: number): boolean =>
    nodes.some((n) => {
      const nw = n.measured?.width ?? w;
      const nh = n.measured?.height ?? h;
      return x < n.position.x + nw + PLACEMENT_MARGIN && x + w + PLACEMENT_MARGIN > n.position.x &&
        y < n.position.y + nh + PLACEMENT_MARGIN && y + h + PLACEMENT_MARGIN > n.position.y;
    });
  for (let y = area.y + PLACEMENT_MARGIN; y + h <= area.y + area.height; y += h / 2) {
    for (let x = area.x + PLACEMENT_MARGIN; x + w <= area.x + area.width; x += w / 2) {
      if (!overlaps(x, y)) return { x, y };
    }
  }
  const cascade = (nodes.length % 8) * 24;
  return { x: area.x + PLACEMENT_MARGIN + cascade, y: area.y + PLACEMENT_MARGIN + cascade };
}
