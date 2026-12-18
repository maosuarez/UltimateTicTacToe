// onlineMatchRunner.ts — the pure match loop a node runs for one online
// tournament pairing: two custom models, X first, until the game ends. Like
// testBrainMatch.ts it knows nothing about React, IPC or timers; the store
// injects the movers (the native `execute_ast_turn` for both sides), the
// pacing and the move callback that feeds the result bus.
//
// Forfeits: a side whose mover throws (invalid IR, engine error, timeout) or
// that returns an illegal move loses the match, so one broken model can never
// stall a whole tournament. The recorded log holds only the legal moves.

import type { GameState, OnlineMatchWinner, Player } from '@ultimate-tricki/types';
import { initGame } from '@ultimate-tricki/game-core';
import type { AgentMove } from '@/types/agent';
import { gameEngineService } from '@/services/game-engine.service';
import { MAX_MOVES } from '@/utils/testBrainMatch';

/** `timedOut`: the engine's safety time limit cut the search. */
export type PairingMove = AgentMove & { timedOut?: boolean };

export interface PairingMovers {
  x: (state: GameState) => Promise<PairingMove>;
  o: (state: GameState) => Promise<PairingMove>;
}

export interface PairingHooks {
  /** After every legal move; awaited, so a slow bus applies back-pressure. */
  onMove: (state: GameState, move: { sb: number; cell: number }, moveNumber: number, player: Player) => Promise<void> | void;
  cancelled: () => boolean;
  pause: () => Promise<void>;
}

export type PairingOutcome =
  | { kind: 'finished'; winner: OnlineMatchWinner; moves: { sb: number; cell: number }[]; forfeit: Player | null; timedOut: boolean }
  | { kind: 'cancelled' };

const other = (p: Player): OnlineMatchWinner => (p === 'X' ? 'O' : 'X');

export async function playPairing(movers: PairingMovers, hooks: PairingHooks): Promise<PairingOutcome> {
  let state = initGame();
  const moves: { sb: number; cell: number }[] = [];
  let timedOut = false;
  const finished = (winner: OnlineMatchWinner, side: Player | null = null): PairingOutcome =>
    ({ kind: 'finished', winner, moves, forfeit: side, timedOut });
  const forfeit = (side: Player): PairingOutcome => finished(other(side), side);

  for (let played = 0; played < MAX_MOVES; played++) {
    await hooks.pause();
    if (hooks.cancelled()) return { kind: 'cancelled' };

    const side = state.turn;
    let move: PairingMove;
    try {
      move = side === 'X' ? await movers.x(state) : await movers.o(state);
    } catch {
      if (hooks.cancelled()) return { kind: 'cancelled' };
      return forfeit(side);
    }
    if (hooks.cancelled()) return { kind: 'cancelled' };
    timedOut ||= move.timedOut === true;

    const applied = gameEngineService.applyMove(state, move.sb, move.cell);
    if (!applied.isValid) return forfeit(side);

    state = applied.nextState;
    const played1 = { sb: move.sb, cell: move.cell };
    moves.push(played1);
    await hooks.onMove(state, played1, played + 1, side);

    if (applied.gameWinner !== null) return finished(applied.gameWinner);
    if (gameEngineService.getLegalMoves(state).length === 0) return finished('draw');
  }
  return finished('draw');
}
