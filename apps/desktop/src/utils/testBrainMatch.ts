// testBrainMatch.ts — the pure match loop behind the AI Laboratory's "Test
// Brain" button. It knows how to alternate two move sources, apply each move
// and decide when the game is over; it knows nothing about React, IPC or
// timers, all of which arrive as injected functions. `useTestBrain` supplies
// the real ones (`execute_ast_turn` for Blue, an agent session for Red).

import type { GameState, Player } from '@ultimate-tricki/types';
import { initGame } from '@ultimate-tricki/game-core';
import type { AgentMove } from '@/types/agent';
import { gameEngineService } from '@/services/game-engine.service';

/** A full board is 81 cells, so no legal game can exceed this. */
export const MAX_MOVES = 81;

export function resultLabel(winner: Player | 'draw'): string {
  if (winner === 'draw') return "It's a draw.";
  return winner === 'X' ? 'Your brain (Blue) wins!' : 'The built-in opponent (Red) wins.';
}

/** i18n key of the same sentence as `resultLabel`. */
export function resultKey(winner: Player | 'draw'): string {
  if (winner === 'draw') return 'builder.lab.draw';
  return winner === 'X' ? 'builder.lab.brainWins' : 'builder.lab.opponentWins';
}

export interface MatchMovers {
  /** Picks Blue's (X) move — the logic on the canvas. */
  brain: (state: GameState) => Promise<AgentMove>;
  /** Picks Red's (O) move — the built-in opponent. */
  opponent: (state: GameState) => Promise<AgentMove>;
}

export interface MatchHooks {
  /** Called after every applied move, so the caller can render it. */
  onMove: (state: GameState, moveNumber: number) => void;
  /** Polled before and after every await; true abandons the match. */
  cancelled: () => boolean;
  /** Paced between moves so the match is watchable. */
  pause: () => Promise<void>;
}

export type MatchOutcome =
  /** The match ended on its own; `message` is ready to show. */
  | { kind: 'finished'; message: string; key: string }
  /** A caller-requested stop (or an unmount): the caller owns the messaging. */
  | { kind: 'cancelled' };

/**
 * Plays a full game from the empty board, Blue first. Never throws for a
 * game-rule reason: an illegal move ends the match with an explanatory
 * message instead. Errors raised by `movers` propagate to the caller.
 */
export async function runTestMatch(movers: MatchMovers, hooks: MatchHooks): Promise<MatchOutcome> {
  let state = initGame();

  for (let played = 0; played < MAX_MOVES; played++) {
    await hooks.pause();
    if (hooks.cancelled()) return { kind: 'cancelled' };

    const move = state.turn === 'X' ? await movers.brain(state) : await movers.opponent(state);
    if (hooks.cancelled()) return { kind: 'cancelled' };

    const applied = gameEngineService.applyMove(state, move.sb, move.cell);
    if (!applied.isValid) {
      return { kind: 'finished', message: 'That move was not legal, so the match stopped.', key: 'builder.lab.illegalMove' };
    }

    state = applied.nextState;
    hooks.onMove(state, played + 1);

    if (applied.gameWinner !== null) {
      return { kind: 'finished', message: resultLabel(applied.gameWinner), key: resultKey(applied.gameWinner) };
    }
    if (gameEngineService.getLegalMoves(state).length === 0) {
      return { kind: 'finished', message: resultLabel('draw'), key: resultKey('draw') };
    }
  }

  return { kind: 'finished', message: 'The match ran out of moves.', key: 'builder.lab.outOfMoves' };
}
