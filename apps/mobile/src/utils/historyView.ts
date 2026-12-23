// What History shows of the match list: the filter, its totals and the days.
import type { HistoryRow } from './historyRows';

export const HISTORY_FILTERS = ['all', 'online', 'ai', 'local'] as const;
export type HistoryFilter = (typeof HISTORY_FILTERS)[number];

export interface HistoryTotals {
  played: number;
  /** Wins of the player; in local games, of X. */
  left: number;
  draws: number;
  /** Losses of the player; in local games, wins of O. */
  right: number;
  /** Local games among others: nobody knows which player was the reader, so they are only counted as played. */
  locals: number;
}

export type HistoryItem = { kind: 'day'; key: string; at: string; day: 'today' | 'yesterday' | 'date' } | { kind: 'match'; key: string; row: HistoryRow };

export const filterRows = (rows: HistoryRow[], filter: HistoryFilter): HistoryRow[] => (filter === 'all' ? rows : rows.filter((r) => r.mode === filter));

export function historyTotals(rows: HistoryRow[], filter: HistoryFilter): HistoryTotals {
  const totals: HistoryTotals = { played: rows.length, left: 0, draws: 0, right: 0, locals: 0 };
  for (const { mode, side, winner, tone } of rows) {
    if (mode === 'local' && filter !== 'local') { totals.locals += 1; continue; }
    const mine = mode === 'local' ? 'X' : side;
    // A match of somebody else on this phone, or an abandoned one, is neither won nor lost.
    if (mine === null) continue;
    if (tone === 'draw') totals.draws += 1;
    else if (winner !== null) totals[winner === mine ? 'left' : 'right'] += 1;
  }
  return totals;
}

/** The day on this phone's calendar. */
const dayKey = (d: Date): string => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Rows, newest first, with a heading before the first match of each day. */
export function withDays(rows: HistoryRow[], now: Date): HistoryItem[] {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  let last: string | null = null;
  return rows.flatMap((row): HistoryItem[] => {
    const match: HistoryItem = { kind: 'match', key: row.key, row };
    const key = dayKey(new Date(row.at));
    if (key === last) return [match];
    last = key;
    return [{ kind: 'day', key: `day-${key}`, at: row.at, day: key === today ? 'today' : key === yesterday ? 'yesterday' : 'date' }, match];
  });
}
