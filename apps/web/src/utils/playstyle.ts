// How somebody plays, read from their stored matches. Pure.
import type { RemoteMatch } from '@/types/match.types';
import { matchTone, matchWinner, viewerSide } from './historyView';

/** Fewer matches than this say nothing about a style. */
export const PLAYSTYLE_MIN_MATCHES = 5;
/** Average moves of a won match, out of 81 at most. */
const FAST_WIN = 36;
const LONG_WIN = 50;

export type PlaystyleKind = 'sprinter' | 'strategist' | 'balanced';

export interface SideRecord { played: number; won: number }

export interface Playstyle {
  kind: PlaystyleKind;
  matches: number;
  asX: SideRecord;
  asO: SideRecord;
  /** Average moves of all their matches. */
  averageMoves: number;
  /** Fewest moves in a won match; null without wins. */
  fastestWin: number | null;
}

const average = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Null until there are enough matches with a known side. */
export function playstyle(matches: readonly RemoteMatch[], userId: string): Playstyle | null {
  const own = matches.filter((m) => viewerSide(m, userId) !== null && m.result !== 'abandoned');
  if (own.length < PLAYSTYLE_MIN_MATCHES) return null;
  const won = own.filter((m) => matchTone(m, userId) === 'win');
  const record = (side: 'X' | 'O'): SideRecord => {
    const played = own.filter((m) => viewerSide(m, userId) === side);
    return { played: played.length, won: played.filter((m) => matchWinner(m) === side).length };
  };
  const pace = average((won.length > 0 ? won : own).map((m) => m.totalMoves));
  return {
    kind: pace <= FAST_WIN ? 'sprinter' : pace >= LONG_WIN ? 'strategist' : 'balanced',
    matches: own.length,
    asX: record('X'),
    asO: record('O'),
    averageMoves: Math.round(average(own.map((m) => m.totalMoves))),
    fastestWin: won.length > 0 ? Math.min(...won.map((m) => m.totalMoves)) : null,
  };
}
