// Medium and hard bots: minimax with alpha-beta pruning and iterative deepening, the
// same search as apps/desktop/src-tauri/src/agents/minimax.rs. A depth that the budget
// cuts short is discarded, so the move always comes from the last complete one.
import { toMove, type BotMove, type Position } from './position';
import type { Slicer } from './slicer';

const WIN_SCORE = 10_000;
const INFINITE = 1_000_000;
/** Plies searched in one go; above them the search may pause. */
const SYNC_PLIES = 2;

/** Value of the position for the side to move when nothing is left to search; null otherwise. */
function leaf(pos: Position, depth: number): number | null {
  const result = pos.result();
  if (result !== null) return result === 'draw' ? 0 : result === pos.turn ? WIN_SCORE : -WIN_SCORE;
  return depth === 0 ? pos.evaluate() : null;
}

function searchNow(pos: Position, depth: number, alphaIn: number, beta: number): number {
  const value = leaf(pos, depth);
  if (value !== null) return value;
  let alpha = alphaIn;
  let best = -INFINITE;
  for (const move of pos.moves()) {
    const before = pos.play(move);
    const score = -searchNow(pos, depth - 1, -beta, -alpha);
    pos.undo(move, before);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Null when the search had to stop. The position is then left mid-line: do not reuse it. */
async function search(pos: Position, depth: number, alphaIn: number, beta: number, slicer: Slicer): Promise<number | null> {
  if (depth <= SYNC_PLIES) return searchNow(pos, depth, alphaIn, beta);
  const value = leaf(pos, depth);
  if (value !== null) return value;
  let alpha = alphaIn;
  let best = -INFINITE;
  for (const move of pos.moves()) {
    if (slicer.over) return null;
    if (slicer.due) await slicer.rest();
    const before = pos.play(move);
    const reply = await search(pos, depth - 1, -beta, -alpha, slicer);
    if (reply === null) return null;
    pos.undo(move, before);
    if (-reply > best) best = -reply;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

export async function minimaxMove(start: Position, maxDepth: number, slicer: Slicer): Promise<BotMove | null> {
  let ordered = start.moves();
  if (ordered.length === 0) return null;
  let bestMove = ordered[0];
  if (ordered.length === 1) return toMove(bestMove);

  for (let depth = 1; depth <= maxDepth; depth++) {
    const pos = start.clone();
    const scored: Array<{ move: number; score: number }> = [];
    let best = -INFINITE;
    let depthMove = ordered[0];
    for (const move of ordered) {
      if (slicer.over) return toMove(bestMove);
      if (slicer.due) await slicer.rest();
      const before = pos.play(move);
      const reply = await search(pos, depth - 1, -INFINITE, -best, slicer);
      if (reply === null) return toMove(bestMove);
      pos.undo(move, before);
      scored.push({ move, score: -reply });
      if (-reply > best) {
        best = -reply;
        depthMove = move;
      }
    }
    bestMove = depthMove;
    // Best first: the next depth then prunes far more. The sort is stable, as in Rust.
    ordered = scored.sort((a, b) => b.score - a.score).map((s) => s.move);
  }
  return toMove(bestMove);
}
