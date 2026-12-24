import { describe, expect, it } from 'vitest';
import type { RemoteMatch } from '@/types/match.types';
import { filterMatches, groupByDay, historyTotals, splitBotName } from '../historyView';
import { playstyle } from '../playstyle';

const at = (iso: string): string => new Date(iso).toISOString();
const match = (over: Partial<RemoteMatch>): RemoteMatch => ({
  id: 'm', mode: 'online', playerXId: 'me', playerOId: 'op', playerXName: 'Me', playerOName: 'Op', result: 'x_wins',
  totalMoves: 40, durationSeconds: 60, ratingChangeX: 0, ratingChangeO: 0, startedAt: '', endedAt: at('2026-12-20T12:00:00'), createdAt: '', ...over,
});

describe('historyTotals', () => {
  it('counts from the viewer side, whichever it was', () => {
    const list = [match({}), match({ playerXId: 'op', playerOId: 'me' }), match({ result: 'draw' })];
    expect(historyTotals(list, 'all', 'me')).toEqual({ played: 3, left: 1, draws: 1, right: 1, locals: 0 });
  });

  it('a local game among others only counts as played; on its own tab it is X against O', () => {
    const local = match({ mode: 'local', result: 'o_wins' });
    expect(historyTotals([match({}), local], 'all', 'me')).toEqual({ played: 2, left: 1, draws: 0, right: 0, locals: 1 });
    expect(historyTotals(filterMatches([match({}), local], 'local'), 'local', 'me')).toMatchObject({ played: 1, left: 0, right: 1 });
  });
});

describe('groupByDay', () => {
  it('names today and yesterday and starts a group per day', () => {
    const days = groupByDay([
      match({ endedAt: at('2026-12-20T09:00:00') }), match({ endedAt: at('2026-12-20T01:00:00') }),
      match({ endedAt: at('2026-12-19T23:00:00') }), match({ endedAt: at('2026-12-01T10:00:00') }),
    ], new Date('2026-12-20T18:00:00'));
    expect(days.map((d) => [d.day, d.matches.length])).toEqual([['today', 2], ['yesterday', 1], ['date', 1]]);
  });
});

describe('splitBotName', () => {
  it('takes the level apart only from a bot', () => {
    expect(splitBotName('Flattie (Easy)', 'ai')).toEqual({ name: 'Flattie', level: 'Easy' });
    expect(splitBotName('Ana (Cali)', 'online')).toEqual({ name: 'Ana (Cali)' });
  });
});

describe('playstyle', () => {
  const five = (over: Partial<RemoteMatch>): RemoteMatch[] => Array.from({ length: 5 }, () => match(over));

  it('says nothing with too few matches, without counting local or abandoned ones', () => {
    expect(playstyle(five({}).slice(1), 'me')).toBeNull();
    expect(playstyle([...five({}).slice(1), match({ mode: 'local' }), match({ result: 'abandoned' })], 'me')).toBeNull();
  });

  it('reads the pace of the wins and the record of each side', () => {
    const style = playstyle([...five({ totalMoves: 30 }), match({ playerXId: 'op', playerOId: 'me', totalMoves: 70 })], 'me');
    expect(style).toMatchObject({ kind: 'sprinter', asX: { played: 5, won: 5 }, asO: { played: 1, won: 0 }, fastestWin: 30, matches: 6 });
    expect(playstyle(five({ totalMoves: 60 }), 'me')?.kind).toBe('strategist');
    expect(playstyle(five({ totalMoves: 42 }), 'me')?.kind).toBe('balanced');
    expect(playstyle(five({ result: 'o_wins' }), 'me')?.fastestWin).toBeNull();
  });
});
