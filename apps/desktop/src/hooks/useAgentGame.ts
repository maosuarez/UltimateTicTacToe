// useAgentGame.ts
// Connects a Python agent session to the bot side of the current game: encodes
// the board for pythonAgentService.makeMove and decodes the answer.

import { useMemo } from 'react';
import type { GameState } from '@ultimate-tricki/types';
import type { PythonGameStatePayload } from '../types/agent.types';
import { pythonAgentService } from '@/services/native/python-agent.service';
import { useAgentTurn } from './useAgentTurn';

// ─── Board encoding helpers ───────────────────────────────────────────────────

/**
 * Encodes a GameState into the PythonGameStatePayload the Python agent expects.
 *
 * board: 9x9 matrix where board[sb][cell] = 1 (X), -1 (O), 0 (empty).
 * player: 1 for X's turn, -1 for O's turn.
 * activeSubboard: [globalRow, globalCol] derived from activeSb, or null.
 * validMoves: all legal global [row, col] pairs on the full 9x9 board.
 *
 * Global coordinate encoding (matches wrapper script convention):
 *   globalRow = sbRow * 3 + cellRow  (0..8)
 *   globalCol = sbCol * 3 + cellCol  (0..8)
 *   where sbRow = Math.floor(sb / 3), sbCol = sb % 3
 *         cellRow = Math.floor(cell / 3), cellCol = cell % 3
 */
function buildPayload(game: GameState): PythonGameStatePayload {
  const board: number[][] = game.sb.map((sb) =>
    sb.cells.map((c) => (c === 'X' ? 1 : c === 'O' ? -1 : 0)),
  );

  const player = game.turn === 'X' ? (1 as const) : (-1 as const);

  let activeSubboard: [number, number] | null = null;
  if (game.activeSb !== null) {
    const sbRow = Math.floor(game.activeSb / 3);
    const sbCol = game.activeSb % 3;
    activeSubboard = [sbRow, sbCol];
  }

  const validMoves: [number, number][] = [];
  const candidateSbs =
    game.activeSb !== null
      ? [game.activeSb]
      : game.sb.map((_, i) => i).filter((i) => game.sb[i].winner === null);

  for (const sb of candidateSbs) {
    const sbRow = Math.floor(sb / 3);
    const sbCol = sb % 3;
    for (let cell = 0; cell < 9; cell++) {
      if (game.sb[sb].cells[cell] === null) {
        const cellRow = Math.floor(cell / 3);
        const cellCol = cell % 3;
        validMoves.push([sbRow * 3 + cellRow, sbCol * 3 + cellCol]);
      }
    }
  }

  return { board, activeSubboard, player, validMoves };
}

/**
 * Decodes a global [macroRow, macroCol] returned by the Python agent back into
 * the (sb, cell) pair required by gameStore.makeMove.
 *
 * The agent returns a coordinate from the validMoves list it received, so the
 * inverse of the encoding in buildPayload applies:
 *   sb   = Math.floor(macroRow / 3) * 3 + Math.floor(macroCol / 3)
 *   cell = (macroRow % 3) * 3 + (macroCol % 3)
 */
function decodeMove(macroRow: number, macroCol: number): { sb: number; cell: number } {
  const sb = Math.floor(macroRow / 3) * 3 + Math.floor(macroCol / 3);
  const cell = (macroRow % 3) * 3 + (macroCol % 3);
  return { sb, cell };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Plays the bot side with the Python agent of `sessionId`.
 * Pass `sessionId = null` to disable (mode !== 'custom_agent').
 */
export function useAgentGame(sessionId: string | null): ReturnType<typeof useAgentTurn> {
  const requestMove = useMemo(() => {
    if (!sessionId) return null;
    return async (game: GameState) => {
      const mv = await pythonAgentService.makeMove(sessionId, buildPayload(game));
      return decodeMove(mv.macroRow, mv.macroCol);
    };
  }, [sessionId]);

  return useAgentTurn(requestMove);
}
