// Pure move rules for local and relayed games. The server has its own copy for
// authoritative online matches.
import type { GameState, Player } from '@ultimate-tricki/types';
import { checkMetaWin, checkWin } from '@ultimate-tricki/game-core';

export interface MoveApplicationResult {
  nextState: GameState;
  gameWinner: Player | 'draw' | null;
  isValid: boolean;
}

function validateMove(game: GameState, sb: number, cell: number, gameWinner: Player | 'draw' | null): boolean {
  if (gameWinner !== null) return false;
  if (sb < 0 || sb > 8 || cell < 0 || cell > 8) return false;
  if (game.sb[sb].winner !== null) return false;
  if (game.sb[sb].cells[cell] !== null) return false;
  if (game.activeSb !== null && game.activeSb !== sb) return false;
  return true;
}

export function applyMove(game: GameState, sb: number, cell: number): MoveApplicationResult {
  if (!validateMove(game, sb, cell, null)) {
    return { nextState: game, gameWinner: null, isValid: false };
  }

  // Only the played sub-board is a new object: the board renders by reference.
  const cells = game.sb[sb].cells.map((c, i) => (i === cell ? game.turn : c));
  const subResult = checkWin(cells);
  const played = subResult.winner
    ? { ...game.sb[sb], cells, winner: subResult.winner, winLine: subResult.line }
    : { ...game.sb[sb], cells };
  const next: GameState = { ...game, sb: game.sb.map((s, i) => (i === sb ? played : s)) };

  const metaResult = checkMetaWin(next.sb.map((s) => s.winner));
  let gameWinner: Player | 'draw' | null = null;
  if (metaResult.winner === 'X' || metaResult.winner === 'O') {
    gameWinner = metaResult.winner;
  } else if (metaResult.winner === 'draw') {
    gameWinner = 'draw';
  }

  const targetSb = next.sb[cell];
  next.activeSb = targetSb.winner ? null : cell;

  const lastMoveNum = next.history[next.history.length - 1]?.n ?? 0;
  next.history = [...next.history, { n: lastMoveNum + 1, by: game.turn, sb, cell }];
  next.lastMove = { sb, cell };
  next.turn = next.turn === 'X' ? 'O' : 'X';

  return { nextState: next, gameWinner, isValid: true };
}
