// replayFrames.ts — turns a recorded tournament move log into one board per
// step, using the same rules code as every other replay (game-core).

import type { GameState, MoveHistory, TournamentReplayMove } from '@ultimate-tricki/types';
import { reconstructBoardState } from '@ultimate-tricki/game-core';

export interface ReplayFrame {
  /** 0 = empty board, otherwise the 1-based number of the move just applied. */
  moveNumber: number;
  /** The move that produced `board`; null for the empty board. */
  move: TournamentReplayMove | null;
  board: GameState;
}

/**
 * Frame i is the board after i moves, so the result has `moves.length + 1`
 * frames and frame 0 is the empty board. Illegal moves are skipped by
 * `reconstructBoardState`, so a corrupt log degrades instead of throwing.
 */
export function buildReplayFrames(moves: readonly TournamentReplayMove[]): ReplayFrame[] {
  const history: MoveHistory[] = moves.map((m, i) => ({ n: i + 1, by: m.player, sb: m.sb, cell: m.cell }));
  const frames: ReplayFrame[] = [{ moveNumber: 0, move: null, board: reconstructBoardState(history, -1) }];
  moves.forEach((move, i) => {
    frames.push({ moveNumber: i + 1, move, board: reconstructBoardState(history, i) });
  });
  return frames;
}
