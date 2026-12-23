import type { HistoryRow } from '../historyRows';
import { filterRows, historyTotals, withDays } from '../historyView';

const row = (key: string, over: Partial<HistoryRow> = {}): HistoryRow => ({
  key, x: 'Ana', o: 'Ben', mode: 'online', moves: 20, at: new Date(2026, 11, 23, 10).toISOString(), label: { kind: 'victory' }, tone: 'win', winner: 'X', side: 'X', ...over,
});
const draw = { winner: null, tone: 'draw', label: { kind: 'draw' } } as const;
const rows = [
  row('won as X'), row('won as O', { mode: 'ai', winner: 'O', side: 'O' }), row('lost', { mode: 'ai', winner: 'O' }), row('draw', draw),
  row('local X', { mode: 'local', side: null }), row('local O', { mode: 'local', side: null, winner: 'O' }), row('local draw', { mode: 'local', side: null, ...draw }),
  row('somebody else', { side: null }), row('abandoned', { winner: null, tone: 'neutral', label: { kind: 'abandoned' } }),
];

describe('history totals', () => {
  it('counts from the player\'s side and leaves local games out of wins and losses', () => {
    expect(historyTotals(rows, 'all')).toEqual({ played: 9, left: 2, draws: 1, right: 1, locals: 3 });
  });

  it('follows the filter', () => {
    expect(historyTotals(filterRows(rows, 'ai'), 'ai')).toEqual({ played: 2, left: 1, draws: 0, right: 1, locals: 0 });
  });

  it('counts local games by the side that won', () => {
    expect(historyTotals(filterRows(rows, 'local'), 'local')).toEqual({ played: 3, left: 1, draws: 1, right: 1, locals: 0 });
  });
});

describe('history days', () => {
  it('puts one heading before each day of this phone\'s calendar', () => {
    const at = (day: number, hour: number): string => new Date(2026, 11, day, hour).toISOString();
    const items = withDays([row('a', { at: at(23, 0) }), row('b', { at: at(22, 23) }), row('c', { at: at(22, 1) }), row('d', { at: at(11, 9) })], new Date(2026, 11, 23, 12));
    expect(items.map((i) => (i.kind === 'day' ? i.day : i.key))).toEqual(['today', 'a', 'yesterday', 'b', 'c', 'date', 'd']);
  });

  it('knows yesterday across a new year', () => {
    const items = withDays([row('a', { at: new Date(2026, 11, 31, 20).toISOString() })], new Date(2027, 0, 1, 1));
    expect(items[0]).toMatchObject({ kind: 'day', day: 'yesterday' });
  });
});
