// Pure helpers behind the result summary. Same rules as the web and desktop
// ResultModal: boards are the sub-boards each side won, duration runs from the
// real start of the game.
import type { TFunction } from 'i18next';
import type { GameState, Player } from '@ultimate-tricki/types';
import { displayLocalName } from './playerName';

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

/** "05:07"; "--:--" when unknown. Digits only, so it reads the same in every language. */
export function formatDuration(seconds: number): string {
  if (seconds <= 0) return '--:--';
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** "X (Ana) won" or "Draw": says which side won because both players may share a name. */
export function winnerText(winner: Player | 'draw', nameX: string, nameO: string, t: TFunction): string {
  if (winner === 'draw') return t('result.draw');
  return t('result.won', { side: winner, name: displayLocalName(winner === 'X' ? nameX : nameO, t) });
}
