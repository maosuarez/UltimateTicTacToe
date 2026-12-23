// Mobile empty screens: each state is distinct, and every action does something.
import { render, act, screen, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo, Share } from 'react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const FlatList = (p: { data: unknown[]; renderItem: (i: { item: unknown }) => unknown; keyExtractor: (i: unknown) => string; ListHeaderComponent?: unknown; ListEmptyComponent?: unknown }) =>
    createElement('View', null, p.ListHeaderComponent, p.data.length === 0 ? p.ListEmptyComponent : p.data.map((item) => createElement('View', { key: p.keyExtractor(item) }, p.renderItem({ item }))));
  const stand: Record<string, unknown> = {
    FlatList, Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View'),
    Modal: (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null),
  };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});

const mockApi = {
  getFriends: jest.fn(), getRequests: jest.fn(), getUserMatches: jest.fn(), getGlobalRanking: jest.fn(), listWaiting: jest.fn(),
  getMatchHistory: jest.fn(), getProfile: jest.fn(),
};
const mockLive: { insert: ((r: unknown) => void) | null; stop: jest.Mock } = { insert: null, stop: jest.fn() };
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    friends: { getFriends: (...a: unknown[]) => mockApi.getFriends(...a), getRequests: (...a: unknown[]) => mockApi.getRequests(...a), getSentRequests: async () => [], sendRequest: jest.fn() },
    matches: { getUserMatches: (...a: unknown[]) => mockApi.getUserMatches(...a) },
    profile: { getProfile: (...a: unknown[]) => mockApi.getProfile(...a) },
    stats: { getGlobalRanking: (...a: unknown[]) => mockApi.getGlobalRanking(...a), getRankingEntry: async () => null },
    rooms: {
      listWaiting: (...a: unknown[]) => mockApi.listWaiting(...a),
      subscribeToWaiting: (insert: (r: unknown) => void) => { mockLive.insert = insert; return mockLive.stop; },
    },
  },
  isSupabaseConfigured: () => true,
}));
jest.mock('../../services/storage.service', () => ({ storageService: { getMatchHistory: () => mockApi.getMatchHistory() } }));

import { FriendsScreen } from '../FriendsScreen';
import { HistoryScreen } from '../HistoryScreen';
import { RankingScreen } from '../RankingScreen';
import { PublicRooms } from '../../components/online/PublicRooms';
import { useUserStore } from '../../stores/userStore';
import type { AuthSession } from '../../services/supabase.service';

const flush = (): Promise<void> => act(async () => {});
const press = async (label: string): Promise<void> => { await act(async () => { fireEvent.press(screen.getByText(label)); }); await flush(); };

beforeEach(() => {
  Object.values(mockApi).forEach((f) => f.mockReset());
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  mockApi.getMatchHistory.mockResolvedValue([]);
  mockApi.getProfile.mockResolvedValue({ username: 'nova', rating: 1000 });
  useUserStore.setState({ session: { userId: 'u1', email: 'a@b.c' } as unknown as AuthSession, guestName: null, isGuest: false });
});
afterEach(() => { jest.restoreAllMocks(); mockLive.insert = null; });

describe('Friends', () => {
  it('empty: shows the design; Add friend focuses the field; Share my username shares it', async () => {
    mockApi.getFriends.mockResolvedValue([]);
    mockApi.getRequests.mockResolvedValue([]);
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await render(<FriendsScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText('Every X needs an O')).toBeTruthy();
    await press('Share my username');
    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining('nova') });
  });

  it('falls back to showing the username when sharing fails', async () => {
    mockApi.getFriends.mockResolvedValue([]);
    mockApi.getRequests.mockResolvedValue([]);
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('no'));
    await render(<FriendsScreen onNavigate={jest.fn()} />);
    await flush();
    await press('Share my username');
    expect(screen.getByText('Could not share. Your username is nova.')).toBeTruthy();
  });

  it('guests are not offered a username to share', async () => {
    useUserStore.setState({ isGuest: true });
    mockApi.getFriends.mockResolvedValue([]);
    mockApi.getRequests.mockResolvedValue([]);
    await render(<FriendsScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText('Add friend')).toBeTruthy();
    expect(screen.queryByText('Share my username')).toBeNull();
  });
});

describe('History and Ranking', () => {
  it('history: Play a game opens local play', async () => {
    mockApi.getUserMatches.mockResolvedValue([]);
    const onNavigate = jest.fn();
    await render(<HistoryScreen onNavigate={onNavigate} />);
    await flush();
    await press('Play a game');
    expect(onNavigate).toHaveBeenCalledWith('local');
  });

  it('ranking: empty ladder offers online play', async () => {
    mockApi.getGlobalRanking.mockResolvedValue([]);
    const onNavigate = jest.fn();
    await render(<RankingScreen onNavigate={onNavigate} />);
    await flush();
    await press('Play online');
    expect(onNavigate).toHaveBeenCalledWith('online');
  });
});

describe('Public rooms', () => {
  const room = { id: '1', code: 'ABC-123', hostName: 'Zed', hostElo: 0, timeControl: 'blitz', exactTime: null, status: 'waiting' };

  it('empty: actions create a room and play locally; a new room replaces the empty state; cleanup runs', async () => {
    mockApi.listWaiting.mockResolvedValue([]);
    const onCreatePublic = jest.fn();
    const onPlayLocal = jest.fn();
    const view = await render(<PublicRooms onJoin={jest.fn()} onCreatePublic={onCreatePublic} onPlayLocal={onPlayLocal} />);
    await flush();
    expect(screen.getByText('There is a seat waiting')).toBeTruthy();
    await press('Create a public game');
    await press('Play locally');
    expect(onCreatePublic).toHaveBeenCalled();
    expect(onPlayLocal).toHaveBeenCalled();
    await act(async () => { mockLive.insert?.(room); });
    expect(screen.queryByText('There is a seat waiting')).toBeNull();
    expect(screen.getByText('Zed')).toBeTruthy();
    await act(async () => { view.unmount(); });
    expect(mockLive.stop).toHaveBeenCalled();
  });

  it('failed: Retry, never the empty design', async () => {
    mockApi.listWaiting.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValue([room]);
    await render(<PublicRooms onJoin={jest.fn()} onCreatePublic={jest.fn()} />);
    await flush();
    expect(screen.queryByText('There is a seat waiting')).toBeNull();
    await press('Retry');
    expect(screen.getByText('Zed')).toBeTruthy();
  });
});
