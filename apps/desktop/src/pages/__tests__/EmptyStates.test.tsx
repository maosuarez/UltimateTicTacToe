// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@/services/i18n';
import type { RemoteMatch } from '@/types/match.types';
import type { FriendWithStatus } from '@/types/friends.types';
import type { UserProfile } from '@/types/user.types';
import type { RankingEntry } from '@/types/api.types';
import type { ErrorKey } from '@/utils/errorMessage';

const refresh = vi.hoisted(() => vi.fn());
const sendRequest = vi.hoisted(() => vi.fn());
const replaysState: { replays: RemoteMatch[]; loading: boolean; error: ErrorKey | null } = { replays: [], loading: false, error: null };
const historyState: { matches: RemoteMatch[]; loading: boolean; error: ErrorKey | null } = { matches: [], loading: false, error: null };
const rankingState: { entries: RankingEntry[]; loading: boolean; error: ErrorKey | null } = { entries: [], loading: false, error: null };
const friendsState: { friends: FriendWithStatus[]; suggested: UserProfile[]; loading: boolean; error: ErrorKey | null } = { friends: [], suggested: [], loading: false, error: null };

vi.mock('@/hooks/useReplays', () => ({ useReplays: () => ({ ...replaysState, refresh }) }));
vi.mock('@/hooks/useMatchHistory', () => ({ useMatchHistory: () => ({ ...historyState, refresh }) }));
vi.mock('@/hooks/useRanking', () => ({ useRanking: () => ({ ...rankingState, myEntry: null, refresh }) }));
vi.mock('@/hooks/useFriends', () => ({
  useFriends: () => ({ ...friendsState, requests: [], sentRequests: [], onlineCount: 0, awayCount: 0, offlineCount: 0, refresh, sendRequest, acceptRequest: vi.fn(), rejectRequest: vi.fn(), cancelRequest: vi.fn() }),
}));
vi.mock('@/components/replay/ReplayThumbnail', () => ({ ReplayThumbnail: () => null }));

const { useUserStore } = await import('@/stores/userStore');
const { ViewReplays } = await import('../ReplaysPage');
const { ViewHistory } = await import('../HistoryPage');
const { ViewFriends } = await import('../FriendsPage');
const { ViewRanking } = await import('../RankingPage');

const navigate = vi.fn();
const nav = { navigate, blueColor: '#00f', redColor: '#f00' };
const match: RemoteMatch = {
  id: 'm1', mode: 'online', playerXId: 'me', playerOId: 'op', playerXName: 'Me', playerOName: 'Opp', result: 'x_wins',
  totalMoves: 20, durationSeconds: 90, ratingChangeX: 8, ratingChangeO: -8, startedAt: '2026-01-01T10:00:00Z',
  endedAt: '2026-01-01T10:01:30Z', createdAt: '2026-01-01T10:01:30Z',
};
const profile = (id: string, username: string): UserProfile =>
  ({ id, username, displayName: username, avatarUrl: null, countryCode: null, bio: null, rating: 1000, createdAt: '', updatedAt: '' });
const friend: FriendWithStatus = {
  friendship: { id: 'f1', requesterId: 'me', addresseeId: 'fr', status: 'accepted', createdAt: '', updatedAt: '' },
  profile: profile('fr', 'Friendly'), onlineStatus: 'online',
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  useUserStore.setState({ session: null, isGuest: false, guestName: null, profile: profile('me', 'nova') });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  Object.assign(replaysState, { replays: [], loading: false, error: null });
  Object.assign(historyState, { matches: [], loading: false, error: null });
  Object.assign(rankingState, { entries: [], loading: false, error: null });
  Object.assign(friendsState, { friends: [], suggested: [], loading: false, error: null });
});

describe('Saved Replays states', () => {
  it('is empty: illustration, one h1, and Play a game opens a real screen', () => {
    render(<ViewReplays {...nav} onSelectReplay={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Your best games will live here' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Play a game' }));
    expect(navigate).toHaveBeenCalledWith('game');
  });

  it('is loading, not empty', () => {
    replaysState.loading = true;
    render(<ViewReplays {...nav} onSelectReplay={vi.fn()} />);
    expect(screen.queryByTestId('empty-replays')).toBeNull();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('keeps the old list when a refresh fails', () => {
    replaysState.replays = [match];
    replaysState.error = 'errors.offline';
    render(<ViewReplays {...nav} onSelectReplay={vi.fn()} />);
    expect(screen.getByRole('button', { name: /view replay/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refresh).toHaveBeenCalled();
  });
});

describe('History and Ranking states', () => {
  it('History empty offers Play a game; failed shows Retry instead', () => {
    const { rerender } = render(<ViewHistory {...nav} onSelectReplay={vi.fn()} />);
    expect(screen.getByTestId('empty-history')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play a game' }));
    expect(navigate).toHaveBeenCalledWith('game');
    historyState.error = 'errors.generic';
    rerender(<ViewHistory {...nav} onSelectReplay={vi.fn()} />);
    expect(screen.queryByTestId('empty-history')).toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('Ranking empty shows the design; failed shows Retry', () => {
    const { rerender } = render(<ViewRanking {...nav} />);
    expect(screen.getByTestId('empty-ranking')).toBeInTheDocument();
    rankingState.error = 'errors.timeout';
    rerender(<ViewRanking {...nav} />);
    expect(screen.queryByTestId('empty-ranking')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refresh).toHaveBeenCalled();
  });
});

describe('Friends states', () => {
  it('is empty and Add friend focuses the username field', () => {
    render(<ViewFriends {...nav} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Every X needs an O' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add friend' }));
    expect(screen.getByLabelText('Username')).toHaveFocus();
  });

  it('copies the username, and falls back to showing it when the clipboard fails', async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ViewFriends {...nav} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy my username' }));
    expect(writeText).toHaveBeenCalledWith('nova');
    await waitFor(() => expect(screen.getByText('Username copied.')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Copy my username' }));
    await waitFor(() => expect(screen.getByText('Could not copy. Your username is nova.')).toBeInTheDocument());
  });

  it('offers guests only what they can use', () => {
    useUserStore.setState({ isGuest: true, guestName: 'Guest_1', profile: null });
    render(<ViewFriends {...nav} />);
    expect(screen.getByRole('button', { name: 'Add friend' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy my username' })).toBeNull();
  });

  it('puts suggested players in the main area', () => {
    friendsState.suggested = [profile('s1', 'grace')];
    render(<ViewFriends {...nav} />);
    expect(screen.getAllByText('grace')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Add grace' }));
    expect(sendRequest).toHaveBeenCalledWith('grace');
  });

  it('keeps the list on a failed refresh and offers Clear filters for a search without results', () => {
    friendsState.friends = [friend];
    friendsState.error = 'errors.generic';
    render(<ViewFriends {...nav} />);
    expect(screen.getByText('Friendly')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search friends'), { target: { value: 'zzz' } });
    expect(screen.queryByTestId('empty-friends')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Friendly')).toBeInTheDocument();
  });

  it('failed is not empty', () => {
    friendsState.error = 'errors.generic';
    render(<ViewFriends {...nav} />);
    expect(screen.queryByTestId('empty-friends')).toBeNull();
  });
});
