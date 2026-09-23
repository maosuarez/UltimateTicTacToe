// aiBuilderSearch.ts — pure reply-alternation rule for hand-wired search
// chains (design D4 of openspec change ai-builder-glass-box-strategy). Mirrors
// `IrModel::check_reply_alternation` in agents/ir.rs; both are exercised by the
// shared vectors in /test-vectors/ir/.

import type { BuilderNodeKind } from '@/types/aiBuilder.types';

interface SearchNode {
  id: string;
  kind: BuilderNodeKind;
}

interface SearchEdge {
  source: string;
  target: string;
  targetHandle: string;
}

export interface ReplyAlternationIssue {
  nodeId: string;
  /** The block needs "My Best Reply" (true) or "Their Best Reply" (false) here. */
  needsMyReply: boolean;
}

/**
 * Labels every Evaluator reachable from an `after_my_move` with the side to
 * move on the positions it evaluates: `after_my_move.evaluator` sees the
 * opponent to move, a reply block's `evaluator` / `quick_look` see the other
 * side, `eval_sum` passes its side through. Returns the first reply block
 * reached with the wrong side (a block reached with both sides is always
 * wrong for one of them), or null. Assumes an acyclic graph.
 */
export function findReplyAlternationIssue(
  nodes: readonly SearchNode[],
  edges: readonly SearchEdge[],
): ReplyAlternationIssue | null {
  const kindOf = new Map(nodes.map((n) => [n.id, n.kind]));
  const inputs = (id: string, ports: readonly string[]): string[] =>
    edges.filter((e) => e.target === id && ports.includes(e.targetHandle)).map((e) => e.source);

  // `true` = the model ("me") is to move, `false` = the opponent.
  const stack: Array<[string, boolean]> = nodes
    .filter((n) => n.kind === 'after_my_move')
    .flatMap((n) => inputs(n.id, ['evaluator']).map((id): [string, boolean] => [id, false]));
  const seen = new Set<string>();
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined) break;
    const [id, meToMove] = next;
    const key = `${id}\u0000${meToMove}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const kind = kindOf.get(id);
    if (kind === 'their_best_reply' || kind === 'my_best_reply') {
      const wantsMe = kind === 'my_best_reply';
      if (wantsMe !== meToMove) return { nodeId: id, needsMyReply: meToMove };
      for (const child of inputs(id, ['evaluator', 'quick_look'])) stack.push([child, !meToMove]);
    } else if (kind === 'eval_sum') {
      for (const child of inputs(id, ['evaluators'])) stack.push([child, meToMove]);
    }
  }
  return null;
}
