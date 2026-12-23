// Every data screen: a failure is told apart from loading and from "really empty", Retry refetches once,
// and a failed refresh keeps what was already shown.
import { render, act, screen, fireEvent } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  // The real FlatList needs a native module this environment cannot load.
  const FlatList = (p: { data: unknown[]; renderItem: (i: { item: unknown }) => unknown; keyExtractor: (i: unknown) => string; ListHeaderComponent?: unknown; ListEmptyComponent?: unknown }) =>
    createElement('View', null, p.ListHeaderComponent, p.data.length === 0 ? p.ListEmptyComponent : p.data.map((item) => createElement('View', { key: p.keyExtractor(item) }, p.renderItem({ item }))));
  const stand: Record<string, unknown> = {
    FlatList, Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View'),
    Modal: (p: { visible: boolean }) => (p.visible ? createElement('Modal', p) : null),
  };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});

const mockApi = {
  getFriends: jest.fn(), getRequests: jest.fn(), getUserMatches: jest.fn(), getProfile: jest.fn(), getRankingEntry: jest.fn(),
  getGlobalRanking: jest.fn(), getAll: jest.fn(), sendRequest: jest.fn(), acceptRequest: jest.fn(), listWaiting: jest.fn(),
  getMatchHistory: jest.fn(),
};
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    friends: {
      getFriends: (...a: unknown[]) => mockApi.getFriends(...a), getRequests: (...a: unknown[]) => mockApi.getRequests(...a), getSentRequests: async () => [],
      sendRequest: (...a: unknown[]) => mockApi.sendRequest(...a), acceptRequest: (...a: unknown[]) => mockApi.acceptRequest(...a),
      rejectRequest: jest.fn(), removeFriend: jest.fn(),
    },
    matches: { getUserMatches: (...a: unknown[]) => mockApi.getUserMatches(...a) },
    profile: { getProfile: (...a: unknown[]) => mockApi.getProfile(...a) },
    stats: { getRankingEntry: (...a: unknown[]) => mockApi.getRankingEntry(...a), getGlobalRanking: (...a: unknown[]) => mockApi.getGlobalRanking(...a) },
    auth: { getLinkedProviders: async () => [], getCurrentSession: async () => null, onAuthStateChange: () => () => {} },
    achievements: { getAll: (...a: unknown[]) => mockApi.getAll(...a) },
    rooms: { listWaiting: (...a: unknown[]) => mockApi.listWaiting(...a), subscribeToWaiting: () => () => undefined },
  },
  isSupabaseConfigured: () => true,
  isPasswordResetAvailable: () => true,
}));
jest.mock('../../services/storage.service', () => ({ storageService: { getMatchHistory: () => mockApi.getMatchHistory() } }));

jest.mock('../../services/transport/ws.service', () => ({ wsService: { disconnect: jest.fn() } }));

import { FriendsScreen } from '../FriendsScreen';
import { HistoryScreen } from '../HistoryScreen';
import { ProfileScreen } from '../ProfileScreen';
import { RankingScreen } from '../RankingScreen';
import { AchievementsScreen } from '../AchievementsScreen';
import { PublicRooms } from '../../components/online/PublicRooms';
import { useUserStore } from '../../stores/userStore';
import en from '../../locales/en.json';
import type { AuthSession } from '../../services/supabase.service';

const RAW = { code: '42P01', message: 'relation "public.friendships" does not exist' };
const OFFLINE = new TypeError('Network request failed');
const flush = (): Promise<void> => act(async () => {});
const press = async (label: string | RegExp): Promise<void> => {
  await act(async () => { fireEvent.press(screen.getByText(label)); });
  await flush();
};
const noRawText = (): void => { expect(screen.queryByText(/relation|public\.|42P01|PGRST/)).toBeNull(); };

const profile = { id: 'u1', username: 'nova', displayName: 'Nova Star', rating: 1234 };
const stats = { totalMatches: 12, wins: 7, losses: 5, bestWinStreak: 3 };
const remote = (id: string): Record<string, unknown> => ({ id, mode: 'online', playerXName: 'Ann', playerOName: 'Bob', result: 'x_wins', totalMoves: 20, endedAt: '2026-12-02T10:00:00Z' });
const localRec = { id: 'a', playerXName: 'Cy', playerOName: 'Di', result: 'draw', totalMoves: 30, playedAt: '2026-12-01T10:00:00Z' };

beforeEach(() => {
  Object.values(mockApi).forEach((f) => f.mockReset());
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockApi.getMatchHistory.mockResolvedValue([]);
  useUserStore.setState({ session: { userId: 'u1', email: 'nova@mail.test' } as unknown as AuthSession, guestName: null, isGuest: false });
});
afterEach(() => { jest.restoreAllMocks(); });

describe('Friends', () => {
  it('failure, then Retry loads the friends once', async () => {
    mockApi.getRequests.mockResolvedValue([]);
    mockApi.getFriends.mockRejectedValueOnce(RAW).mockResolvedValue([{ friendship: { id: 'f1' }, profile }]);
    await render(<FriendsScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText(en.errors.generic)).toBeTruthy();
    expect(screen.queryByText('Every X needs an O')).toBeNull();
    noRawText();
    await press('Retry');
    expect(mockApi.getFriends).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Nova Star')).toBeTruthy();
    expect(screen.queryByText(en.errors.generic)).toBeNull();
  });

  it('when both lists fail there is one Retry, and it reloads both', async () => {
    mockApi.getFriends.mockRejectedValueOnce(OFFLINE).mockResolvedValue([{ friendship: { id: 'f1' }, profile }]);
    mockApi.getRequests.mockRejectedValueOnce(OFFLINE).mockResolvedValue([]);
    await render(<FriendsScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getAllByText('Retry')).toHaveLength(1);
    await press('Retry');
    expect(mockApi.getFriends).toHaveBeenCalledTimes(2);
    expect(mockApi.getRequests).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Nova Star')).toBeTruthy();
    expect(screen.queryByText('Retry')).toBeNull();
  });

  it('truly empty says so; loading is not empty', async () => {
    mockApi.getRequests.mockResolvedValue([]);
    let answer: (v: unknown[]) => void = () => {};
    mockApi.getFriends.mockReturnValue(new Promise((r) => { answer = r; }));
    await render(<FriendsScreen onNavigate={jest.fn()} />);
    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByText('Every X needs an O')).toBeNull();
    await act(async () => { answer([]); });
    expect(screen.getByText('Every X needs an O')).toBeTruthy();
  });

  it('requests that fail do not hide the friends', async () => {
    mockApi.getFriends.mockResolvedValue([{ friendship: { id: 'f1' }, profile }]);
    mockApi.getRequests.mockRejectedValue(OFFLINE);
    await render(<FriendsScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText('Nova Star')).toBeTruthy();
    expect(screen.getByText(en.errors.offline)).toBeTruthy();
  });

  it('action notices are readable, and the intended ones stay', async () => {
    mockApi.getFriends.mockResolvedValue([]);
    mockApi.getRequests.mockResolvedValue([]);
    mockApi.sendRequest.mockRejectedValueOnce(RAW).mockRejectedValueOnce({ code: 'USER_NOT_FOUND', message: 'No player named "zed"' });
    await render(<FriendsScreen onNavigate={jest.fn()} />);
    await flush();
    await fireEvent.changeText(screen.getByLabelText('Username to add'), 'zed');
    await press('Add');
    expect(screen.getByText(en.errors.generic)).toBeTruthy();
    noRawText();
    await press('Add');
    expect(screen.getByText('No player named "zed"')).toBeTruthy();
  });
});

describe('History', () => {
  it('shows local matches with a Retry notice when only the cloud fails, without duplicates after Retry', async () => {
    mockApi.getMatchHistory.mockResolvedValue([localRec]);
    mockApi.getUserMatches.mockRejectedValueOnce(OFFLINE).mockResolvedValue([remote('m1')]);
    await render(<HistoryScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText('Cy')).toBeTruthy();
    expect(screen.getByText(new RegExp(`Cloud matches could not be loaded. ${en.errors.offline}`))).toBeTruthy();
    expect(screen.queryByText('Your best games will live here')).toBeNull();
    await press('Retry');
    expect(screen.getAllByText('Cy')).toHaveLength(1);
    expect(screen.getAllByText('Ann')).toHaveLength(1);
    expect(screen.queryByText(/could not be loaded/)).toBeNull();
    expect(screen.getByText('2 matches played')).toBeTruthy();
  });

  it('only says the empty design when both sources are empty', async () => {
    let answer: (v: unknown[]) => void = () => {};
    mockApi.getUserMatches.mockReturnValue(new Promise((r) => { answer = r; }));
    await render(<HistoryScreen onNavigate={jest.fn()} />);
    expect(screen.queryByText('Your best games will live here')).toBeNull();
    expect(screen.getByText('Loading matches…')).toBeTruthy();
    await act(async () => { answer([]); });
    expect(screen.getByText('Your best games will live here')).toBeTruthy();
  });

  it('a failed cloud with nothing local is a failure, not an empty history', async () => {
    mockApi.getUserMatches.mockRejectedValue(RAW);
    await render(<HistoryScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.queryByText('Your best games will live here')).toBeNull();
    expect(screen.getByText(/could not be loaded/)).toBeTruthy();
  });
});

describe('Profile', () => {
  const nav = jest.fn();
  beforeEach(() => { mockApi.getAll.mockResolvedValue([]); mockApi.getUserMatches.mockResolvedValue([]); });

  it('never shows a signed-in player as Guest or with a made-up rating', async () => {
    mockApi.getRankingEntry.mockRejectedValue(OFFLINE);
    await render(<ProfileScreen onNavigate={nav} />);
    expect(screen.queryByText('Guest')).toBeNull();
    await flush();
    expect(screen.queryByText('Guest')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.getAllByText('nova@mail.test').length).toBeGreaterThan(0);
    expect(screen.getByText(en.errors.offline)).toBeTruthy();
    expect(screen.queryByText('Edit')).toBeNull();
  });

  it('keeps the rating when only the matches fail, and Retry fetches only what failed', async () => {
    mockApi.getRankingEntry.mockResolvedValue({ profile, stats, rank: 48 });
    mockApi.getUserMatches.mockRejectedValueOnce(RAW);
    await render(<ProfileScreen onNavigate={nav} />);
    await flush();
    expect(screen.getByText('1234')).toBeTruthy();
    expect(screen.getByText('#48')).toBeTruthy();
    expect(screen.queryByText(en.profile.noRated)).toBeNull();
    noRawText();
    await press('Retry');
    expect(mockApi.getRankingEntry).toHaveBeenCalledTimes(1);
    expect(screen.getByText(en.profile.noRated)).toBeTruthy();
  });

  it('a guest signs in right there, and nothing is asked to the server', async () => {
    useUserStore.setState({ session: null, isGuest: true, guestName: 'Guest_AB12' });
    await render(<ProfileScreen onNavigate={nav} />);
    await flush();
    expect(screen.getByText('Guest_AB12')).toBeTruthy();
    expect(screen.getByText(en.auth.emailOrUsername)).toBeTruthy();
    expect(screen.queryByText(en.profile.yourElo)).toBeNull();
    expect(screen.queryByText(en.settings.changePassword)).toBeNull();
    expect(mockApi.getRankingEntry).not.toHaveBeenCalled();
  });
});

describe('Ranking and Achievements', () => {
  it('ranking: readable failure, Retry, then data', async () => {
    mockApi.getGlobalRanking.mockRejectedValueOnce(RAW).mockResolvedValue([{ rank: 1, profile, stats }]);
    await render(<RankingScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText(en.errors.generic)).toBeTruthy();
    noRawText();
    await press('Retry');
    expect(screen.getByText('Nova Star')).toBeTruthy();
  });

  it('ranking: an empty ladder is empty, not a failure', async () => {
    mockApi.getGlobalRanking.mockResolvedValue([]);
    await render(<RankingScreen onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText('The board is empty')).toBeTruthy();
  });

  it('achievements: failure, Retry, then data', async () => {
    mockApi.getAll.mockRejectedValueOnce(OFFLINE).mockResolvedValue([{ id: 'a1', name: 'First win', description: 'Win once', emoji: '🏆', isHidden: false, unlocked: true }]);
    await render(<AchievementsScreen onBack={jest.fn()} onNavigate={jest.fn()} />);
    await flush();
    expect(screen.getByText(en.errors.offline)).toBeTruthy();
    await press('Retry');
    expect(screen.getByText('First win')).toBeTruthy();
    expect(screen.getByText('1 / 1 unlocked')).toBeTruthy();
  });
});

describe('Public rooms', () => {
  it('public rooms: loading, failure with Retry, then the list', async () => {
    let fail: (e: unknown) => void = () => {};
    mockApi.listWaiting.mockReturnValueOnce(new Promise((_, r) => { fail = r; })).mockResolvedValue([{ id: '1', code: 'ABC-123', hostName: 'Zed', hostElo: 0, timeControl: 'blitz', exactTime: null, status: 'waiting' }]);
    await render(<PublicRooms onJoin={jest.fn()} />);
    expect(screen.getByText('Loading rooms…')).toBeTruthy();
    expect(screen.queryByText(/No open rooms/)).toBeNull();
    await act(async () => { fail(OFFLINE); });
    expect(screen.getByText(en.errors.offline)).toBeTruthy();
    expect(screen.queryByText(/No open rooms/)).toBeNull();
    await press('Retry');
    expect(screen.getByText('Zed')).toBeTruthy();
  });
});
