// The podium holds the first three and the player always sees their own row.
import { act, render, screen } from '@testing-library/react-native';

let mockSeen: ((e: { viewableItems: Array<{ item: unknown }> }) => void) | undefined;
let mockItems: Array<{ key: string }> = [];
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const FlatList = (p: { data: Array<{ key: string }>; renderItem: (i: { item: unknown }) => unknown; onViewableItemsChanged: typeof mockSeen }) => {
    mockSeen = p.onViewableItemsChanged;
    mockItems = p.data;
    return createElement('View', { testID: 'ladder' }, p.data.map((item) => createElement('View', { key: item.key }, p.renderItem({ item }))));
  };
  const stand: Record<string, unknown> = { FlatList, Text: (p: Record<string, unknown>) => createElement('Text', p) };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
const mockStats = { getGlobalRanking: jest.fn(), getRankingEntry: jest.fn() };
jest.mock('../../services/supabase.service', () => ({ isSupabaseConfigured: () => true, supabaseService: { get stats() { return mockStats; } } }));

import { RankingScreen } from '../RankingScreen';
import { useUserStore } from '../../stores/userStore';

const entry = (rank: number, id = `p${rank}`) => ({ rank, profile: { id, username: id, displayName: id, avatarUrl: null, rating: 1900 - rank * 10 }, stats: { totalMatches: 10, wins: 5 } });
const open = async (): Promise<void> => { await render(<RankingScreen onNavigate={jest.fn()} />); await act(async () => {}); };
const show = (...keys: string[]): Promise<void> => act(async () => mockSeen?.({ viewableItems: mockItems.filter((i) => keys.includes(i.key)).map((item) => ({ item })) }));

beforeEach(() => {
  mockStats.getGlobalRanking.mockResolvedValue([1, 2, 3, 4, 5].map((r) => entry(r)));
  mockStats.getRankingEntry.mockResolvedValue(entry(48, 'me'));
  useUserStore.setState({ session: { userId: 'me', email: 'a@b.c' } as never, isGuest: false });
});

describe('RankingScreen', () => {
  it('puts three on the podium and lists the rest', async () => {
    await open();
    expect(mockItems.map((i) => i.key)).toEqual(['podium', 'p4', 'p5']);
    expect(screen.getByLabelText('1. p1, 1890')).toBeTruthy();
  });

  it('keeps the row of a player far down in sight, with their real position', async () => {
    await open();
    await show('podium', 'p4');
    expect(screen.getByTestId('own-place')).toBeTruthy();
    expect(screen.getByText('48')).toBeTruthy();
  });

  it('does not repeat the row while it is on screen', async () => {
    mockStats.getGlobalRanking.mockResolvedValue([entry(1), entry(2), entry(3), entry(4, 'me'), entry(5)]);
    await open();
    await show('podium', 'me');
    expect(screen.queryByTestId('own-place')).toBeNull();
    await show('p5');
    expect(screen.getByTestId('own-place')).toBeTruthy();
  });

  it('stands two players on the podium, and shows nothing of their own to a guest', async () => {
    mockStats.getRankingEntry.mockClear();
    mockStats.getGlobalRanking.mockResolvedValue([entry(1), entry(2)]);
    useUserStore.setState({ session: null, isGuest: true });
    await open();
    expect(screen.getByLabelText('2. p2, 1880')).toBeTruthy();
    expect(screen.queryByTestId('own-place')).toBeNull();
    expect(mockStats.getRankingEntry).not.toHaveBeenCalled();
  });
});
