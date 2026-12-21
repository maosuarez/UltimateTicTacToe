import i18n from '../../services/i18n';
import { buildHistoryRows } from '../historyRows';
import { displayPlayerName } from '../playerName';
import { resultLabelText } from '../matchResultText';
import type { RemoteMatch } from '../../types/match.types';
import type { LocalMatchRecord } from '../../services/storage.service';

const remote = (over: Partial<RemoteMatch> = {}): RemoteMatch => ({
  id: 'c1', mode: 'online', playerXId: 'me', playerOId: 'them', playerXName: 'Ana', playerOName: 'Ben', result: 'x_wins',
  totalMoves: 20, durationSeconds: 60, ratingChangeX: 0, ratingChangeO: 0, startedAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:05:00Z',
  createdAt: '2026-12-01T10:05:00Z', ...over,
});
const local = (over: Partial<LocalMatchRecord> = {}): LocalMatchRecord => ({
  id: 'l1', playerXName: 'Ana', playerOName: 'Ben', result: 'x', totalMoves: 20, playedAt: '2026-12-01T10:05:10Z', ...over,
});
const labels = (r: ReturnType<typeof buildHistoryRows>): string[] => r.map((x) => resultLabelText(x.label, i18n.t));

describe('buildHistoryRows', () => {
  it('lists a match once when the phone copy stores the cloud id, as Victory for the winner', () => {
    const rows = buildHistoryRows([remote()], [local({ cloudId: 'c1', mode: 'online', mySide: 'X', ownerId: 'me' })], 'me');
    expect(rows).toHaveLength(1);
    expect(labels(rows)).toEqual(['Victory']);
  });

  it('hides an old record without id when players, result, moves and time agree', () => {
    expect(buildHistoryRows([remote()], [local()], 'me')).toHaveLength(1);
  });

  it.each([
    ['another result', { result: 'o' as const }],
    ['another move count', { totalMoves: 21 }],
    ['another name', { playerOName: 'Cleo' }],
    ['a far end time', { playedAt: '2026-12-01T12:00:00Z' }],
  ])('keeps both when an old record differs by %s', (_n, over) => {
    expect(buildHistoryRows([remote()], [local(over)], 'me')).toHaveLength(2);
  });

  it('lets one cloud match hide only one of two identical old records', () => {
    expect(buildHistoryRows([remote()], [local({ id: 'a' }), local({ id: 'b' })], 'me')).toHaveLength(2);
  });

  it('does not fuzzy-match a record that has a cloud id of another match', () => {
    expect(buildHistoryRows([remote()], [local({ cloudId: 'other' })], 'me')).toHaveLength(2);
  });

  it('shows the phone copy while the cloud is unavailable, and once it is back', () => {
    const copy = local({ cloudId: 'c1' });
    expect(buildHistoryRows(null, [copy], 'me')).toHaveLength(1);
    expect(buildHistoryRows([remote()], [copy], 'me')).toHaveLength(1);
  });

  it('describes a local game by its winner, and never as Victory', () => {
    expect(labels(buildHistoryRows(null, [local({ mode: 'local', ownerId: 'me' })], 'me'))).toEqual(['X (Ana) won']);
  });

  it('shows a cloud local game by its winner', () => {
    expect(labels(buildHistoryRows([remote({ mode: 'local', playerOId: null })], [], 'me'))).toEqual(['X (Ana) won']);
  });

  it('does not show another account\'s phone match as the viewer\'s own', () => {
    const theirs = local({ mode: 'online', mySide: 'X', ownerId: 'someone-else' });
    expect(labels(buildHistoryRows(null, [theirs], 'me'))).toEqual(['X (Ana) won']);
    expect(labels(buildHistoryRows(null, [theirs], null))).toEqual(['X (Ana) won']);
    expect(labels(buildHistoryRows(null, [theirs], 'someone-else'))).toEqual(['Victory']);
  });

  it('keeps an old online record neutral: its side was never stored', () => {
    expect(labels(buildHistoryRows(null, [local()], 'me'))).toEqual(['X (Ana) won']);
  });

  it('sorts newest first', () => {
    const rows = buildHistoryRows([remote({ id: 'c2', endedAt: '2026-12-02T10:00:00Z' })], [local({ playedAt: '2026-12-03T10:00:00Z' })], 'me');
    expect(rows.map((r) => r.at)).toEqual(['2026-12-03T10:00:00Z', '2026-12-02T10:00:00Z']);
  });

  it('keeps names as stored; the screen then shows a built-in AI opponent the same way whichever words an older build stored', () => {
    const rows = buildHistoryRows([
      remote({ id: 'a', playerOName: 'Flattie (Difícil)' }),
      remote({ id: 'b', playerOName: 'Strategist (Hard)' }),
      remote({ id: 'c', playerOName: 'Alex (Difícil)' }),
    ], [], 'me');
    expect(rows.map((r) => displayPlayerName(r.o, i18n.t))).toEqual(['Flattie (Hard)', 'Strategist (Hard)', 'Alex (Difícil)']);
  });
});
