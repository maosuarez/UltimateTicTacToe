// aiBuilder.types.ts — serializable canvas state and validation results of the
// visual AI Builder. The IR itself lives in @ultimate-tricki/types (ir.ts).

import type { Node } from '@xyflow/react';
import type { IrComparison, IrCounter, IrModel, IrNodeType, IrPortType, IrSignedBy, IrSpot } from '@ultimate-tricki/types';

/** The IR block types plus the "Model Output" terminal node, which exists only on the canvas. */
export type BuilderNodeKind = IrNodeType | 'model_output';

/** Editable numeric parameters; which ones apply depends on the node kind. */
export interface NodeParams {
  /** `eval_rollouts.playouts`. */
  playouts?: number;
  weight?: number;
  /** A flat-board cell index (0-8). `cell_is_empty.cell` / `play_cell.cell`. */
  cell?: number;
  /** The right-hand side of a `count_check` comparison. */
  value?: number;
  /** `count_check.counter`. String enum, not a number. */
  counter?: IrCounter;
  /** `count_check.comparison`. String enum, not a number. */
  comparison?: IrComparison;
  /** Every Evaluator leaf's `points` (integer). */
  points?: number;
  /** Top-K of a reply block (integer, 0 = all replies). */
  consider?: number;
  /** `move_board_is.spot` / `move_sends_to.spot`. String enum, not a number. */
  spot?: IrSpot;
}

/** Param keys whose value is a clampable number. */
export type NumericParamKey = 'playouts' | 'weight' | 'cell' | 'value' | 'points' | 'consider';
/** Param keys whose value is a string enum validated against a fixed option list. */
export type EnumParamKey = 'counter' | 'comparison' | 'spot';

export type ParamKey = NumericParamKey | EnumParamKey;

export interface BuilderPosition {
  x: number;
  y: number;
}

export interface BuilderNode {
  id: string;
  kind: BuilderNodeKind;
  position: BuilderPosition;
  params: NodeParams;
  /** Rendered size reported by xyflow; needed so nodes become visible. */
  measured?: { width?: number; height?: number };
  selected?: boolean;
}

/** `source` output feeds input port `targetHandle` of `target`. Not part of the IR. */
export interface BuilderEdge {
  id: string;
  source: string;
  target: string;
  targetHandle: string;
  selected?: boolean;
}

export interface BuilderGraph {
  nodes: BuilderNode[];
  edges: BuilderEdge[];
}

export interface BuilderViewport {
  x: number;
  y: number;
  zoom: number;
}

// ─── Validation ──────────────────────────────────────────────────────────────

/** A value of an issue: plain, or a block / port type / input port that must be named in the language on screen. */
export type IssueValue = string | number | { block: string } | { portType: IrPortType } | { input: string } | { param: string };
export type IssueParams = Record<string, IssueValue>;

/** Mirrors the Rust `IrError` variants, plus builder-only rules (name). */
export type BuilderIssueCode =
  | 'invalid_name'
  | 'node_count'
  | 'invalid_id'
  | 'duplicate_node_id'
  | 'param_out_of_range'
  | 'unknown_node'
  | 'unknown_port'
  | 'duplicate_edge'
  | 'type_mismatch'
  | 'port_connections'
  | 'invalid_root'
  | 'cycle'
  | 'unreachable_node'
  | 'unsupported_node_kind'
  /** A reply (search) block is reached with the wrong side to move. */
  | 'reply_alternation'
  /** Warning: a Sieve with no rules and no tie-break plays at random. */
  | 'empty_sieve';

export interface BuilderIssue {
  code: BuilderIssueCode;
  severity: 'error' | 'warning';
  /** English text for logs and tests; screens show `issueText(issue)` instead. */
  message: string;
  /** i18n key and values of the text screens show. */
  key?: string;
  params?: IssueParams;
  /** Node the issue is about, when there is one. */
  nodeId?: string;
}

export interface CompileMeta {
  name: string;
  /** null for unsigned (test-play) models; injected at save time. */
  signedBy: IrSignedBy | null;
}

export type CompileResult =
  | { ok: true; ir: IrModel; warnings: BuilderIssue[] }
  | { ok: false; errors: BuilderIssue[] };

// ─── Connection checks ───────────────────────────────────────────────────────

export interface ConnectionRequest {
  source: string;
  target: string;
  targetHandle: string;
}

export type ConnectionRejection =
  | 'self_loop'
  | 'unknown_node'
  | 'unknown_port'
  | 'type_mismatch'
  | 'duplicate'
  | 'cycle'
  | 'port_full';

export type ConnectionCheck = { ok: true } | { ok: false; reason: ConnectionRejection; message: string; key: string; params?: IssueParams };

// ─── xyflow node shapes ──────────────────────────────────────────────────────

export type BlockNodeData = { kind: IrNodeType; params: NodeParams; invalid: boolean };
export type BlockFlowNode = Node<BlockNodeData, 'builderBlock'>;
export type OutputFlowNode = Node<Record<string, never>, 'builderOutput'>;
export type BuilderFlowNode = BlockFlowNode | OutputFlowNode;
