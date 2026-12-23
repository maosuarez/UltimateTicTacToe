// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import type { RemoteMatch } from '@/types/match.types';
import type { FriendWithStatus } from '@/types/friends.types';
import type { ErrorKey } from '@/utils/errorMessage';

const match: RemoteMatch = {
  id: 'm1', mode: 'online', playerXId: 'me', playerOId: 'op', playerXName: 'Me', playerOName: 'Opp', result: 'x_wins',
  totalMoves: 20, durationSeconds: 90, ratingChangeX: 8, ratingChangeO: -8, startedAt: '2026-01-01T10:00:00Z',
  endedAt: '2026-01-01T10:01:30Z', createdAt: '2026-01-01T10:01:30Z',
};
const friend: FriendWithStatus = {
  friendship: { id: 'f1', requesterId: 'me', addresseeId: 'fr', status: 'accepted', createdAt: '', updatedAt: '' },
  profile: { id: 'fr', username: 'Friendly', displayName: 'Friendly', avatarUrl: null, countryCode: null, bio: null, rating: 1100, createdAt: '', updatedAt: '' },
  onlineStatus: 'online',
};

const replaysState: { replays: RemoteMatch[]; loading: boolean; error: ErrorKey | null; refresh: () => void } = { replays: [], loading: false, error: null, refresh: vi.fn() };
const historyState: { matches: RemoteMatch[]; loading: boolean; error: ErrorKey | null; refresh: () => void } = { matches: [], loading: false, error: null, refresh: vi.fn() };
const friendsState: { friends: FriendWithStatus[]; error: ErrorKey | null; refresh: () => void } = { friends: [], error: null, refresh: vi.fn() };

vi.mock('@/hooks/useReplays', () => ({ useReplays: () => replaysState }));
vi.mock('@/hooks/useMatchHistory', () => ({ useMatchHistory: () => historyState }));
vi.mock('@/hooks/useFriends', () => ({
  useFriends: () => ({
    friends: friendsState.friends, requests: [], sentRequests: [], suggested: [], onlineCount: 1, awayCount: 0, offlineCount: 0, loading: false,
    error: friendsState.error, refresh: friendsState.refresh, sendRequest: vi.fn(), acceptRequest: vi.fn(), rejectRequest: vi.fn(), cancelRequest: vi.fn(),
  }),
}));
vi.mock('@/components/replay/ReplayThumbnail', () => ({ ReplayThumbnail: () => null }));

const { useUserStore } = await import('@/stores/userStore');
const { ViewReplays } = await import('../ReplaysPage');
const { ViewHistory } = await import('../HistoryPage');
const { ViewFriends } = await import('../FriendsPage');

const nav = { navigate: vi.fn(), blueColor: '#00f', redColor: '#f00' };

afterEach(() => {
  cleanup();
  Object.assign(replaysState, { replays: [], loading: false, error: null, refresh: vi.fn() });
  Object.assign(historyState, { matches: [], loading: false, error: null, refresh: vi.fn() });
  Object.assign(friendsState, { friends: [], error: null, refresh: vi.fn() });
});

describe('Saved Replays', () => {
  it('has only controls that do something: no Rename, no delete cross, no Import PGN', () => {
    useUserStore.setState({ session: null });
    replaysState.replays = [match];
    const onSelectReplay = vi.fn();
    render(<ViewReplays {...nav} onSelectReplay={onSelectReplay} />);

    expect(screen.queryByText(/rename/i)).toBeNull();
    expect(screen.queryByText(/import pgn/i)).toBeNull();
    // Home + View Replay are the only buttons left.
    expect(screen.getAllByRole('button').map((b) => b.textContent?.trim())).toEqual(['Home', 'View Replay']);
    fireEvent.click(screen.getByRole('button', { name: /view replay/i }));
    expect(onSelectReplay).toHaveBeenCalledWith(match);
  });

  it('shows a readable failure with a Retry that refetches', () => {
    replaysState.error = 'errors.offline';
    render(<ViewReplays {...nav} onSelectReplay={vi.fn()} />);

    expect(screen.getByText('No connection. Check your network and try again.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(replaysState.refresh).toHaveBeenCalledTimes(1);
  });
});

describe('History', () => {
  it('only describes what the page does', () => {
    historyState.matches = [match];
    render(<ViewHistory {...nav} onSelectReplay={vi.fn()} />);

    expect(screen.getByText('1 match')).toBeInTheDocument();
    expect(screen.queryByText(/filter/i)).toBeNull();
  });

  it('fails with a readable message and Retry', () => {
    historyState.error = 'errors.timeout';
    render(<ViewHistory {...nav} onSelectReplay={vi.fn()} />);

    expect(screen.getByText('The request took too long. Try again.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(historyState.refresh).toHaveBeenCalledTimes(1);
  });
});

describe('Friends', () => {
  it('has no "More options" button without an action', () => {
    friendsState.friends = [friend];
    render(<ViewFriends {...nav} navigateToProfile={vi.fn()} />);

    expect(screen.queryByTitle('More options')).toBeNull();
    expect(screen.getByTitle('View profile')).toBeInTheDocument();
  });

  it('fails with a readable message and Retry', () => {
    friendsState.error = 'errors.generic';
    render(<ViewFriends {...nav} />);

    expect(screen.getByText('Something went wrong. Try again.')).toBeInTheDocument();
    expect(screen.queryByText(/haven't added any friends/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(friendsState.refresh).toHaveBeenCalledTimes(1);
  });
});
