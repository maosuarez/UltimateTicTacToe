// aiBuilderGraph.ts — pure helpers over the builder canvas graph: port lookup,
// parameter defaults/clamping, the initial graph and IR -> graph loading.

import { IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { IrModel, IrNode, IrNodeType, IrPortSpec, IrPortType } from '@ultimate-tricki/types';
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
  minimax: { depth: 3 },
  flat_monte_carlo: { playouts: 50 },
  win_or_block: {},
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
};

export function defaultParams(type: IrNodeType): NodeParams {
  return { ...DEFAULT_PARAMS[type] };
}

/**
 * Clamps/validates `value` against the block's param spec: numeric params are
 * rounded (for integer-step params) and clamped to their min/max (NaN falls
 * back to the minimum); enum params (`counter`, `comparison`) are checked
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
    case 'minimax':
      return { depth: node.depth };
    case 'flat_monte_carlo':
      return { playouts: node.playouts };
    case 'prefer_center':
    case 'prefer_corner':
    case 'random_noise':
      return { weight: node.weight };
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
 * Canonical example shown in the builder guide: "Win or Block" takes an
 * immediate win or blocks the opponent's, otherwise falls back to "Best Score",
 * which rates moves with Center, Corner and a little Luck.
 */
export function createDemoModel(name: string = DEMO_MODEL_NAME): IrModel {
  return {
    version: 1,
    name,
    signed_by: null,
    root: 'win_or_block_1',
    nodes: [
      { id: 'win_or_block_1', type: 'win_or_block' },
      { id: 'best_scored_1', type: 'best_scored' },
      { id: 'prefer_center_1', type: 'prefer_center', weight: 5 },
      { id: 'prefer_corner_1', type: 'prefer_corner', weight: 3 },
      { id: 'random_noise_1', type: 'random_noise', weight: 1 },
    ],
    edges: [
      { from: 'best_scored_1', to: 'win_or_block_1', to_port: 'fallback' },
      { from: 'prefer_center_1', to: 'best_scored_1', to_port: 'scorers' },
      { from: 'prefer_corner_1', to: 'best_scored_1', to_port: 'scorers' },
      { from: 'random_noise_1', to: 'best_scored_1', to_port: 'scorers' },
    ],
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
