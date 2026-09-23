// onlineMatchBoard.ts — turns an online pairing's move list (as carried by the
// result bus / OnlineLiveMatch) into the current board, using the same rules
// code as every other replay (game-core). Players are inferred by alternation
// since the bus move list carries no `player` field: X always moves first.

import type { GameState, MoveHistory } from '@ultimate-tricki/types';
import { reconstructBoardState } from '@ultimate-tricki/game-core';

/** Builds the board after every move in `moves` has been applied, X first, alternating. Pure. */
export function buildOnlineMatchBoard(moves: readonly { sb: number; cell: number }[]): GameState {
  const history: MoveHistory[] = moves.map((m, i) => ({
    n: i + 1,
    by: i % 2 === 0 ? 'X' : 'O',
    sb: m.sb,
    cell: m.cell,
  }));
  return reconstructBoardState(history, history.length - 1);
}
