// Shared builders for AI Builder tests (not a test file itself).

import type { BuilderEdge, BuilderGraph, BuilderNode, BuilderNodeKind, NodeParams } from '@/types/aiBuilder.types';
import { OUTPUT_NODE_ID, OUTPUT_PORT, defaultParams, edgeId } from '@/utils/aiBuilderGraph';

export const node = (id: string, kind: BuilderNodeKind, params?: NodeParams): BuilderNode => ({
  id,
  kind,
  position: { x: 0, y: 0 },
  params: params ?? (kind === 'model_output' ? {} : defaultParams(kind)),
});

export const edge = (source: string, target: string, targetHandle: string): BuilderEdge => ({
  id: edgeId(source, target, targetHandle),
  source,
  target,
  targetHandle,
});

export const outputNode = (): BuilderNode => node(OUTPUT_NODE_ID, 'model_output');
export const toOutput = (source: string): BuilderEdge => edge(source, OUTPUT_NODE_ID, OUTPUT_PORT);

export const graph = (nodes: BuilderNode[], edges: BuilderEdge[]): BuilderGraph => ({
  nodes: [...nodes, outputNode()],
  edges,
});

/** win_or_block(root) <- best_scored(pick) <- prefer_center(c), prefer_corner(k), random_noise(n) */
export const composedGraph = (): BuilderGraph =>
  graph(
    [
      node('root', 'win_or_block'),
      node('pick', 'best_scored'),
      node('c', 'prefer_center', { weight: 5 }),
      node('k', 'prefer_corner', { weight: 3 }),
      node('n', 'random_noise', { weight: 2 }),
    ],
    [
      edge('pick', 'root', 'fallback'),
      edge('c', 'pick', 'scorers'),
      edge('k', 'pick', 'scorers'),
      edge('n', 'pick', 'scorers'),
      toOutput('root'),
    ],
  );

/**
 * if_then_else(test = cell_is_empty(4), then = play_center, otherwise = random_move), a v2 IR
 * kind. Pass `includeOtherwise: false` to omit the optional `otherwise` branch entirely (no
 * orphan node left behind).
 */
export const ruleGraph = (includeOtherwise = true): BuilderGraph => {
  const nodes = [node('rule', 'if_then_else'), node('q', 'cell_is_empty', { cell: 4 }), node('then_move', 'play_center')];
  const edges = [edge('q', 'rule', 'test'), edge('then_move', 'rule', 'then'), toOutput('rule')];
  if (includeOtherwise) {
    nodes.push(node('else_move', 'random_move'));
    edges.push(edge('else_move', 'rule', 'otherwise'));
  }
  return graph(nodes, edges);
};
