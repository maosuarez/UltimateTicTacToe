// aiBuilderConnection.ts — pure check used to accept or reject a connection the
// user is drawing, before it enters the graph. Mirrors the edge rules that the
// compiler (aiBuilderCompile.ts) and the Rust validator enforce on a whole model.

import { IR_LIMITS } from '@ultimate-tricki/types';
import type {
  BuilderEdge,
  BuilderGraph,
  ConnectionCheck,
  ConnectionRejection,
  ConnectionRequest,
  IssueParams,
} from '@/types/aiBuilder.types';
import { INPUT_PORT_LABELS, OUTPUT_NODE_INFO, PORT_INFO, blockLabel } from '@/config/aiBlocks';
import { getInputPorts, getOutputType } from './aiBuilderGraph';

const reject = (reason: ConnectionRejection, message: string, key: string, params?: IssueParams): ConnectionCheck => ({ ok: false, reason, message, key, ...(params === undefined ? {} : { params }) });

/** True if `from` can already reach `to` following edges forward. */
function reaches(edges: readonly BuilderEdge[], from: string, to: string): boolean {
  const seen = new Set<string>();
  const stack = [from];
  while (stack.length > 0) {
    const id = stack.pop();
    if (id === undefined || seen.has(id)) continue;
    if (id === to) return true;
    seen.add(id);
    for (const e of edges) if (e.source === id) stack.push(e.target);
  }
  return false;
}

export function checkConnection(graph: BuilderGraph, req: ConnectionRequest): ConnectionCheck {
  if (req.source === req.target) return reject('self_loop', 'A block cannot be plugged into itself.', 'builder.issues.selfLoop');

  const source = graph.nodes.find((n) => n.id === req.source);
  const target = graph.nodes.find((n) => n.id === req.target);
  if (!source || !target) return reject('unknown_node', 'That block no longer exists.', 'builder.issues.blockGone');

  const sourceType = getOutputType(source.kind);
  if (sourceType === null) return reject('type_mismatch', `${OUTPUT_NODE_INFO.label} has nothing to plug into another block.`, 'builder.issues.outputNothing', { output: { block: 'model_output' } });

  const port = getInputPorts(target.kind).find((p) => p.name === req.targetHandle);
  if (!port) return reject('unknown_port', 'That block has no such input.', 'builder.issues.noSuchPort');

  if (sourceType !== port.type) {
    return reject(
      'type_mismatch',
      `A ${PORT_INFO[sourceType].label} cannot be plugged into a ${PORT_INFO[port.type].label} input. ` +
        `"${INPUT_PORT_LABELS[port.name] ?? OUTPUT_NODE_INFO.portLabel}" needs a ${PORT_INFO[port.type].label}.`,
      'builder.issues.connMismatch',
      { source: { portType: sourceType }, wanted: { portType: port.type }, port: { input: port.name } },
    );
  }

  const existing = graph.edges.filter((e) => e.target === req.target && e.targetHandle === req.targetHandle);
  if (existing.some((e) => e.source === req.source)) {
    return reject('duplicate', 'Those two blocks are already connected.', 'builder.issues.alreadyConnected');
  }
  if (reaches(graph.edges, req.target, req.source)) {
    return reject('cycle', 'That would create a loop. Blocks cannot depend on themselves.', 'builder.issues.wouldLoop');
  }
  const capacity = port.multi ? IR_LIMITS.maxMultiInputs : 1;
  if (existing.length >= capacity) {
    const targetName = blockLabel(target.kind);
    return reject(
      'port_full',
      port.multi
        ? `${targetName} accepts at most ${capacity} connections here.`
        : `${targetName} already has something plugged in here. Remove that connection first.`,
      port.multi ? 'builder.issues.portFullMulti' : 'builder.issues.portFull',
      { block: { block: target.kind }, max: capacity },
    );
  }
  return { ok: true };
}
