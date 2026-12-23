// Pure helpers behind the result summary. Same rules as the web and desktop
// ResultModal: boards are the sub-boards each side won, duration runs from the
// real start of the game.
import type { GameState } from '@ultimate-tricki/types';

export function boardsWon(game: GameState): { x: number; o: number } {
  return {
    x: game.sb.filter((s) => s.winner === 'X').length,
    o: game.sb.filter((s) => s.winner === 'O').length,
  };
}

/** Whole seconds from the start of the game to its end; 0 when the start is unknown. */
export function matchSeconds(startedAt: string | null, endedAtMs: number): number {
  const start = startedAt === null ? NaN : Date.parse(startedAt);
  return Number.isNaN(start) ? 0 : Math.max(0, Math.round((endedAtMs - start) / 1000));
}
