// History: each match once, from the signed-in player's side, with readable texts.
import { render, act, screen, fireEvent } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const FlatList = (p: { data: unknown[]; renderItem: (i: { item: unknown }) => unknown; keyExtractor: (i: unknown) => string; ListHeaderComponent?: unknown; ListEmptyComponent?: unknown }) =>
    createElement('View', null, p.ListHeaderComponent, p.data.length === 0 ? p.ListEmptyComponent : p.data.map((item) => createElement('View', { key: p.keyExtractor(item) }, p.renderItem({ item }))));
  const stand: Record<string, unknown> = { FlatList, Text: host('Text'), TextInput: host('TextInput') };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});

const mockRemote = jest.fn();
const mockLocal = jest.fn();
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { matches: { getUserMatches: (...a: unknown[]) => mockRemote(...a) } },
  isSupabaseConfigured: () => true,
}));
jest.mock('../../services/storage.service', () => ({ storageService: { getMatchHistory: () => mockLocal() } }));

import { HistoryScreen } from '../HistoryScreen';
import { useHomeStore } from '../../stores/homeStore';
import { useUserStore } from '../../stores/userStore';
import type { AuthSession } from '../../services/supabase.service';

const me: AuthSession = { userId: 'me', email: 'a@b.c', accessToken: 't', refreshToken: 'r', expiresAt: 0, isAnonymous: false };
const remote = (over: Record<string, unknown> = {}) => ({
  id: 'c1', mode: 'online', playerXId: 'me', playerOId: 'them', playerXName: 'Ana', playerOName: 'Ben', result: 'x_wins', totalMoves: 20,
  durationSeconds: 60, ratingChangeX: 0, ratingChangeO: 0, startedAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:05:00Z', createdAt: '2026-12-01T10:05:00Z', ...over,
});

beforeEach(() => {
  useUserStore.setState({ session: me });
  mockRemote.mockReset();
  mockLocal.mockReset();
});

describe('HistoryScreen', () => {
  it('lists a match stored in both places once, as Victory', async () => {
    mockRemote.mockResolvedValue([remote()]);
    mockLocal.mockResolvedValue([{ id: 'l1', cloudId: 'c1', mode: 'online', mySide: 'X', ownerId: 'me', playerXName: 'Ana', playerOName: 'Ben', result: 'x', totalMoves: 20, playedAt: '2026-12-01T10:05:01Z' }]);
    await render(<HistoryScreen onNavigate={jest.fn()} />);
    await act(async () => {});
    expect(screen.getAllByText('Victory')).toHaveLength(1);
    expect(screen.getByText('1 match played')).toBeTruthy();
  });

  it('shows Defeat from the loser\'s side and never a raw enum', async () => {
    mockRemote.mockResolvedValue([remote({ result: 'o_wins' })]);
    mockLocal.mockResolvedValue([]);
    await render(<HistoryScreen onNavigate={jest.fn()} />);
    await act(async () => {});
    expect(screen.getByText('Defeat')).toBeTruthy();
    expect(screen.queryByText(/X_WINS|x_wins|X wins/)).toBeNull();
  });

  it('keeps the phone matches when the cloud fails, without duplicating them once it answers', async () => {
    mockRemote.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValueOnce([remote()]);
    mockLocal.mockResolvedValue([{ id: 'l1', cloudId: 'c1', playerXName: 'Ana', playerOName: 'Ben', result: 'x', totalMoves: 20, playedAt: '2026-12-01T10:05:01Z' }]);
    await render(<HistoryScreen onNavigate={jest.fn()} />);
    await act(async () => {});
    expect(screen.getByText('Ana won')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Retry')); });
    await act(async () => {});
    expect(screen.queryAllByText(/^Ana won$|Victory|Defeat/)).toHaveLength(1);
    expect(screen.getByText('Victory')).toBeTruthy();
  });

  it('changes the list and the totals with the filter; local games count by side', async () => {
    mockRemote.mockResolvedValue([
      remote(), remote({ id: 'c2', mode: 'ai', playerOId: null, playerOName: 'Tactician (Medium)', result: 'o_wins' }),
      remote({ id: 'c3', mode: 'local', playerOId: null, playerXName: 'Eva', playerOName: 'Luis', result: 'o_wins' }),
    ]);
    mockLocal.mockResolvedValue([]);
    await render(<HistoryScreen onNavigate={jest.fn()} />);
    await act(async () => {});
    const totals = (): string[] => ['left', 'draws', 'right'].map((k) => screen.getByTestId(`history-${k}`).props.accessibilityLabel as string);
    const open = (name: string): Promise<void> => act(async () => { fireEvent.press(screen.getByText(name)); });
    // Every match, not only the latest.
    expect(mockRemote).toHaveBeenCalledWith('me', undefined);
    expect(totals()).toEqual(['Wins: 1', 'Draws: 0', 'Losses: 1']);
    expect(screen.getByText('The local match does not count as a win or a loss')).toBeTruthy();

    await open('AI');
    expect(screen.getByText('1 match played')).toBeTruthy();
    expect(totals()).toEqual(['Wins: 0', 'Draws: 0', 'Losses: 1']);
    expect(screen.getByText('Tactician')).toBeTruthy();
    expect(screen.getByText('Medium')).toBeTruthy();
    expect(screen.queryByText('Ben')).toBeNull();

    await open('Local');
    expect(totals()).toEqual(['X won: 0', 'Draws: 0', 'O won: 1']);
    expect(screen.getByText('Luis won')).toBeTruthy();
    expect(screen.queryByText(/does not count/)).toBeNull();
  });

  it('an empty filter leads to that way of playing', async () => {
    mockRemote.mockResolvedValue([remote()]);
    mockLocal.mockResolvedValue([]);
    const onNavigate = jest.fn();
    await render(<HistoryScreen onNavigate={onNavigate} />);
    await act(async () => {});
    await act(async () => { fireEvent.press(screen.getByText('AI')); });
    expect(screen.getByText('No matches against the AI yet')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Play a game')); });
    expect(useHomeStore.getState().mode).toBe('ai');
    expect(onNavigate).toHaveBeenCalledWith('home');
  });
});
