// Easy bot: flat Monte Carlo, like apps/desktop/src-tauri/src/agents/flat_mc.rs. Each
// legal move gets the same number of random games and the best win rate is played.
import { toMove, type BotMove, type Position } from './position';
import type { Slicer } from './slicer';

/** 1 for a win of the side that moved into `start`, 0.5 for a draw, 0 for a loss. */
function rollout(start: Position, scratch: Position, random: () => number): number {
  scratch.copyFrom(start);
  const bot = start.turn === 0 ? 1 : 0;
  for (;;) {
    const result = scratch.result();
    if (result !== null) return result === 'draw' ? 0.5 : result === bot ? 1 : 0;
    const moves = scratch.moves();
    scratch.play(moves[Math.floor(random() * moves.length)]);
  }
}

export async function monteCarloMove(start: Position, simsPerMove: number, slicer: Slicer, random: () => number = Math.random): Promise<BotMove | null> {
  const moves = start.moves();
  if (moves.length === 0) return null;
  const after = moves.map((move) => {
    const p = start.clone();
    p.play(move);
    return p;
  });
  const scores = moves.map(() => 0);
  const scratch = start.clone();
  // One game per move and round: a slow phone that stops early has still tried every move equally.
  for (let round = 0; round < simsPerMove; round++) {
    if (slicer.over) break;
    for (let i = 0; i < moves.length; i++) {
      if (slicer.due) await slicer.rest();
      scores[i] += rollout(after[i], scratch, random);
    }
  }
  return toMove(moves[scores.indexOf(Math.max(...scores))]);
}
