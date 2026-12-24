// What History shows of the stored matches: the filter, its totals and the days. Pure.
import type { Player } from '@ultimate-tricki/types';
import type { MatchMode, RemoteMatch } from '@/types/match.types';

export const HISTORY_FILTERS = ['all', 'online', 'ai', 'local'] as const;
export type HistoryFilter = (typeof HISTORY_FILTERS)[number];

/** `neutral`: a game between two people on this device, or one nobody finished. */
export type MatchTone = 'win' | 'loss' | 'draw' | 'neutral';

export interface HistoryTotals {
  played: number;
  /** Wins of the player; in local games, of X. */
  left: number;
  draws: number;
  /** Losses of the player; in local games, wins of O. */
  right: number;
  /** Local games among others: nobody knows which player was the reader, so they only count as played. */
  locals: number;
}

export interface HistoryDay {
  key: string;
  at: string;
  day: 'today' | 'yesterday' | 'date';
  matches: RemoteMatch[];
}

/** The side of the viewer; null in local games and in matches they were not in. */
export function viewerSide(match: { mode: MatchMode; playerXId: string | null; playerOId: string | null }, viewerId: string | null): Player | null {
  if (match.mode === 'local' || viewerId === null) return null;
  return match.playerXId === viewerId ? 'X' : match.playerOId === viewerId ? 'O' : null;
}

export const matchWinner = ({ result }: Pick<RemoteMatch, 'result'>): Player | null => (result === 'x_wins' ? 'X' : result === 'o_wins' ? 'O' : null);

export function matchTone(match: RemoteMatch, viewerId: string | null): MatchTone {
  if (match.result === 'draw') return 'draw';
  const winner = matchWinner(match);
  const side = viewerSide(match, viewerId);
  if (winner === null || side === null) return 'neutral';
  return winner === side ? 'win' : 'loss';
}

export const filterMatches = (matches: RemoteMatch[], filter: HistoryFilter): RemoteMatch[] => (filter === 'all' ? matches : matches.filter((m) => m.mode === filter));

export function historyTotals(matches: RemoteMatch[], filter: HistoryFilter, viewerId: string | null): HistoryTotals {
  const totals: HistoryTotals = { played: matches.length, left: 0, draws: 0, right: 0, locals: 0 };
  for (const match of matches) {
    if (match.mode === 'local' && filter !== 'local') { totals.locals += 1; continue; }
    const mine = match.mode === 'local' ? 'X' : viewerSide(match, viewerId);
    if (mine === null) continue;
    const winner = matchWinner(match);
    if (match.result === 'draw') totals.draws += 1;
    else if (winner !== null) totals[winner === mine ? 'left' : 'right'] += 1;
  }
  return totals;
}

/** The day on this computer's calendar. */
const dayKey = (d: Date): string => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Matches, newest first, grouped by the day they ended. */
export function groupByDay(matches: RemoteMatch[], now: Date): HistoryDay[] {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const days: HistoryDay[] = [];
  for (const match of matches) {
    const key = dayKey(new Date(match.endedAt));
    const open = days[days.length - 1];
    if (open?.key === key) open.matches.push(match);
    else days.push({ key, at: match.endedAt, day: key === today ? 'today' : key === yesterday ? 'yesterday' : 'date', matches: [match] });
  }
  return days;
}

/** A built-in rival is stored as "Name (Level)"; the level goes on its own line. */
export function splitBotName(name: string, mode: MatchMode): { name: string; level?: string } {
  const bot = mode === 'ai' ? /^(.+) \(([^()]+)\)$/.exec(name) : null;
  return bot ? { name: bot[1], level: bot[2] } : { name };
}
