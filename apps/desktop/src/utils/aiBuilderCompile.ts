// aiBuilderCompile.ts — pure graph -> IR compiler. Applies every rule of the
// Rust validator (agents/ir.rs `IrModel::validate`) so a model that compiles
// here is accepted by the interpreter. Output is deterministic: nodes are
// sorted by id, edges by (from, to, to_port), and object keys are emitted in a
// fixed order, so the same graph always yields byte-identical JSON.

import { IR_LIMITS, irNodeMinVersion } from '@ultimate-tricki/types';
import type { IrEdge, IrModel, IrNode } from '@ultimate-tricki/types';
import type {
  BuilderEdge,
  BuilderGraph,
  BuilderIssue,
  BuilderIssueCode,
  BuilderNode,
  CompileMeta,
  CompileResult,
} from '@/types/aiBuilder.types';
import { BLOCK_INFO, INPUT_PORT_LABELS, OUTPUT_NODE_INFO, PORT_INFO, blockLabel } from '@/config/aiBlocks';
import type { ParamSpec } from '@/config/aiBlocks';
import { MODEL_NAME_MAX, getInputPorts, getOutputType } from './aiBuilderGraph';

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function inRange(value: number | undefined, min: number, max: number, integer: boolean): value is number {
  return value !== undefined && Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value));
}

/** Builds the IR node for a canvas node, or null when a parameter is missing or out of range. */
export function buildIrNode(node: BuilderNode): IrNode | null {
  const { id, kind, params } = node;
  const { depth, playouts, weight, cell, sensorValue } = IR_LIMITS;
  switch (kind) {
    case 'random_move':
    case 'win_or_block':
    case 'best_scored':
    case 'can_win_now':
    case 'opponent_can_win_now':
    case 'all_of':
    case 'any_of':
    case 'not_this':
    case 'if_then_else':
    case 'play_center':
    case 'play_corner':
      return { id, type: kind };
    case 'minimax':
      return inRange(params.depth, depth.min, depth.max, true) ? { id, type: kind, depth: params.depth } : null;
    case 'flat_monte_carlo':
      return inRange(params.playouts, playouts.min, playouts.max, true)
        ? { id, type: kind, playouts: params.playouts }
        : null;
    case 'prefer_center':
    case 'prefer_corner':
    case 'random_noise':
      return inRange(params.weight, weight.min, weight.max, false) ? { id, type: kind, weight: params.weight } : null;
    case 'cell_is_empty':
    case 'play_cell':
      return inRange(params.cell, cell.min, cell.max, true) ? { id, type: kind, cell: params.cell } : null;
    case 'count_check': {
      if (!inRange(params.value, sensorValue.min, sensorValue.max, true)) return null;
      const counterSpec = BLOCK_INFO.count_check.params.find((p): p is Extract<ParamSpec, { key: 'counter' }> => p.key === 'counter');
      const comparisonSpec = BLOCK_INFO.count_check.params.find(
        (p): p is Extract<ParamSpec, { key: 'comparison' }> => p.key === 'comparison',
      );
      const counter = params.counter;
      const comparison = params.comparison;
      if (counter === undefined || !counterSpec?.options.some((o) => o.value === counter)) return null;
      if (comparison === undefined || !comparisonSpec?.options.some((o) => o.value === comparison)) return null;
      return { id, type: kind, counter, comparison, value: params.value };
    }
    case 'model_output':
      return null;
  }
}

/** The specific param spec that made `node` fail `buildIrNode`, for a precise error message. */
function firstInvalidParam(node: BuilderNode): ParamSpec | null {
  if (node.kind === 'model_output') return null;
  for (const spec of BLOCK_INFO[node.kind].params) {
    if (spec.kind === 'number') {
      if (!inRange(node.params[spec.key], spec.min, spec.max, spec.step === 1)) return spec;
    } else if (spec.key === 'counter') {
      if (node.params.counter === undefined || !spec.options.some((o) => o.value === node.params.counter)) return spec;
    } else if (node.params.comparison === undefined || !spec.options.some((o) => o.value === node.params.comparison)) {
      return spec;
    }
  }
  return null;
}

/** Human-facing "the setting is out of range" message, naming the param when a block has more than one. */
function paramOutOfRangeMessage(node: BuilderNode): string {
  const label = blockLabel(node.kind);
  if (node.kind === 'model_output') return `${label}: the setting is out of range.`;
  const paramCount = BLOCK_INFO[node.kind].params.length;
  const bad = firstInvalidParam(node);
  if (paramCount > 1 && bad) return `${label}: the "${bad.label}" setting is out of range.`;
  return `${label}: the setting is out of range.`;
}

/** Ids of every node that (transitively) feeds `root`. */
function ancestorsOf(root: string, edges: readonly BuilderEdge[]): Set<string> {
  const reached = new Set<string>();
  const stack = [root];
  while (stack.length > 0) {
    const id = stack.pop();
    if (id === undefined || reached.has(id)) continue;
    reached.add(id);
    for (const e of edges) if (e.target === id) stack.push(e.source);
  }
  return reached;
}

/** Kahn's algorithm, as in the Rust validator: acyclic iff every node can be removed in dependency order. */
function hasCycle(nodeIds: readonly string[], edges: readonly BuilderEdge[]): boolean {
  const pending = new Map<string, number>(nodeIds.map((id) => [id, 0]));
  for (const e of edges) pending.set(e.target, (pending.get(e.target) ?? 0) + 1);
  const ready = nodeIds.filter((id) => pending.get(id) === 0);
  let removed = 0;
  while (ready.length > 0) {
    const id = ready.pop();
    if (id === undefined) break;
    removed++;
    for (const e of edges) {
      if (e.source !== id) continue;
      const left = (pending.get(e.target) ?? 0) - 1;
      pending.set(e.target, left);
      if (left === 0) ready.push(e.target);
    }
  }
  return removed !== nodeIds.length;
}

export function compileGraphToIr(graph: BuilderGraph, meta: CompileMeta): CompileResult {
  const errors: BuilderIssue[] = [];
  const fail = (code: BuilderIssueCode, message: string, nodeId?: string): void => {
    errors.push({ code, severity: 'error', message, ...(nodeId === undefined ? {} : { nodeId }) });
  };

  const name = meta.name.trim();
  if (name.length === 0) fail('invalid_name', 'Give your model a name.');
  else if (name.length > MODEL_NAME_MAX) fail('invalid_name', `The model name can have at most ${MODEL_NAME_MAX} characters.`);

  const blocks = graph.nodes.filter((n) => n.kind !== 'model_output');
  if (blocks.length < 1) fail('node_count', 'Add at least one block to build your model.');
  else if (blocks.length > IR_LIMITS.maxNodes) fail('node_count', `A model can use at most ${IR_LIMITS.maxNodes} blocks.`);
  if (graph.nodes.filter((n) => n.kind === 'model_output').length !== 1) {
    fail('invalid_root', `The canvas needs exactly one ${OUTPUT_NODE_INFO.label} block.`);
  }

  const byId = new Map<string, BuilderNode>();
  const irNodes = new Map<string, IrNode>();
  for (const node of graph.nodes) {
    if (node.id.length === 0 || node.id.length > IR_LIMITS.maxIdLength) {
      fail('invalid_id', `A block has an invalid id: "${node.id}".`, node.id);
    }
    if (node.kind !== 'model_output') {
      const irNode = buildIrNode(node);
      if (irNode === null) fail('param_out_of_range', paramOutOfRangeMessage(node), node.id);
      else irNodes.set(node.id, irNode);
    }
    if (byId.has(node.id)) fail('duplicate_node_id', `Two blocks share the id "${node.id}".`, node.id);
    else byId.set(node.id, node);
  }

  const seenEdges = new Set<string>();
  const incoming = new Map<string, number>();
  const validEdges: BuilderEdge[] = [];
  for (const edge of graph.edges) {
    const from = byId.get(edge.source);
    const to = byId.get(edge.target);
    if (!from || !to) {
      fail('unknown_node', `A connection points to a block that does not exist: "${from ? edge.target : edge.source}".`);
      continue;
    }
    const port = getInputPorts(to.kind).find((p) => p.name === edge.targetHandle);
    if (!port) {
      fail('unknown_port', `${blockLabel(to.kind)} has no input called "${edge.targetHandle}".`, to.id);
      continue;
    }
    const key = `${edge.source}\u0000${edge.target}\u0000${edge.targetHandle}`;
    if (seenEdges.has(key)) {
      fail('duplicate_edge', `${blockLabel(from.kind)} is connected to ${blockLabel(to.kind)} more than once.`, to.id);
      continue;
    }
    seenEdges.add(key);
    const sourceType = getOutputType(from.kind);
    if (sourceType !== port.type) {
      const sourceLabel = sourceType === null ? blockLabel(from.kind) : `A ${PORT_INFO[sourceType].label}`;
      fail('type_mismatch', `${sourceLabel} cannot be plugged into a ${PORT_INFO[port.type].label} input of ${blockLabel(to.kind)}.`, to.id);
      continue;
    }
    const portKey = `${edge.target}\u0000${port.name}`;
    incoming.set(portKey, (incoming.get(portKey) ?? 0) + 1);
    validEdges.push(edge);
  }

  for (const node of graph.nodes) {
    for (const port of getInputPorts(node.kind)) {
      const count = incoming.get(`${node.id}\u0000${port.name}`) ?? 0;
      const min = port.optional ? 0 : 1;
      const max = port.multi ? IR_LIMITS.maxMultiInputs : 1;
      if (count >= min && count <= max) continue;
      const wanted = PORT_INFO[port.type].label;
      if (node.kind === 'model_output') {
        fail('invalid_root', `Plug the Decider that should play your moves into ${OUTPUT_NODE_INFO.label}.`, node.id);
      } else if (count === 0) {
        fail('port_connections', `${blockLabel(node.kind)} needs a ${wanted} plugged into "${INPUT_PORT_LABELS[port.name]}".`, node.id);
      } else {
        fail('port_connections', `${blockLabel(node.kind)} has too many connections on "${INPUT_PORT_LABELS[port.name]}" (max ${max}).`, node.id);
      }
    }
  }

  const feedsOutput = (e: BuilderEdge): boolean => byId.get(e.target)?.kind === 'model_output';
  const rootEdge = validEdges.find(feedsOutput);
  const blockEdges = validEdges.filter((e) => !feedsOutput(e));
  if (hasCycle(blocks.map((n) => n.id), blockEdges)) fail('cycle', 'Blocks are connected in a loop. A block cannot depend on itself.');

  if (errors.length > 0 || rootEdge === undefined) return { ok: false, errors };

  const used = ancestorsOf(rootEdge.source, blockEdges);
  const warnings: BuilderIssue[] = blocks
    .filter((n) => !used.has(n.id))
    .map((n) => ({
      code: 'unreachable_node',
      severity: 'warning',
      message: `${blockLabel(n.kind)} is not connected to ${OUTPUT_NODE_INFO.label}, so it will be ignored.`,
      nodeId: n.id,
    }));

  const nodes = [...used].sort(compare).flatMap((id) => irNodes.get(id) ?? []);
  const edges: IrEdge[] = blockEdges
    .filter((e) => used.has(e.target))
    .map((e) => ({ from: e.source, to: e.target, to_port: e.targetHandle }))
    .sort((a, b) => compare(a.from, b.from) || compare(a.to, b.to) || compare(a.to_port, b.to_port));

  // Emit the lowest version that fits the graph: 1 when every emitted node kind is a v1
  // kind, 2 as soon as any v2 kind is used. This keeps pre-existing v1 models' canonical
  // JSON — and therefore their registered SHA-256 hash — byte-identical.
  let version: 1 | 2 = 1;
  for (const n of nodes) {
    const minVersion = irNodeMinVersion(n.type);
    if (minVersion > version) version = minVersion;
  }
  // Unreachable given the loop above (it derives `version` from these same nodes), but the
  // Rust validator enforces this on read, so guard it here too rather than only on paper.
  for (const n of nodes) {
    if (irNodeMinVersion(n.type) > version) {
      fail('unsupported_node_kind', `${blockLabel(n.type)} needs a newer version of the AI Builder than this model uses.`, n.id);
    }
  }
  if (errors.length > 0) return { ok: false, errors };

  const ir: IrModel = {
    version,
    name,
    signed_by: meta.signedBy && { user_id: meta.signedBy.user_id, display_name: meta.signedBy.display_name },
    root: rootEdge.source,
    nodes,
    edges,
  };
  return { ok: true, ir, warnings };
}
