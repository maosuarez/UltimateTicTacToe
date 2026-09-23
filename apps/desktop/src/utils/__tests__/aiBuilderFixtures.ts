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

/** best_scored(pick) <- prefer_center(c), prefer_corner(k), random_noise(n): all v1 kinds. */
export const scoredGraph = (): BuilderGraph =>
  graph(
    [
      node('pick', 'best_scored'),
      node('c', 'prefer_center', { weight: 5 }),
      node('k', 'prefer_corner', { weight: 3 }),
      node('n', 'random_noise', { weight: 2 }),
    ],
    [edge('c', 'pick', 'scorers'), edge('k', 'pick', 'scorers'), edge('n', 'pick', 'scorers'), toOutput('pick')],
  );

/** priority_list(root) <- rule_1: move_wins_game(w); tiebreak: prefer_center(c), prefer_corner(k), random_noise(n). */
export const composedGraph = (): BuilderGraph =>
  graph(
    [
      node('root', 'priority_list'),
      node('w', 'move_wins_game'),
      node('c', 'prefer_center', { weight: 5 }),
      node('k', 'prefer_corner', { weight: 3 }),
      node('n', 'random_noise', { weight: 2 }),
    ],
    [
      edge('w', 'root', 'rule_1'),
      edge('c', 'root', 'tiebreak'),
      edge('k', 'root', 'tiebreak'),
      edge('n', 'root', 'tiebreak'),
      toOutput('root'),
    ],
  );

/**
 * best_scored(root) <- after_my_move(after) <- reply blocks (`replies`, outermost
 * first: `their_best_reply` for 'their', `my_best_reply` for 'my') <- eval_sum(sum)
 * <- eval_game_over(over), eval_boards_won(won).
 */
export const chainGraph = (replies: ReadonlyArray<'their' | 'my'> = ['their', 'my']): BuilderGraph => {
  const nodes = [
    node('root', 'best_scored'),
    node('after', 'after_my_move'),
    node('sum', 'eval_sum'),
    node('over', 'eval_game_over', { points: 10000 }),
    node('won', 'eval_boards_won', { points: 100 }),
  ];
  const edges = [edge('after', 'root', 'scorers'), edge('over', 'sum', 'evaluators'), edge('won', 'sum', 'evaluators'), toOutput('root')];
  let parent = 'after';
  replies.forEach((side, i) => {
    const id = `r${i}`;
    nodes.push(node(id, side === 'their' ? 'their_best_reply' : 'my_best_reply', { consider: 0 }));
    edges.push(edge(id, parent, 'evaluator'));
    parent = id;
  });
  edges.push(edge('sum', parent, 'evaluator'));
  return graph(nodes, edges);
};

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
