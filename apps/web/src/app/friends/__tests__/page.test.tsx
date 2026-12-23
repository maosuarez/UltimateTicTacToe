import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@/services/i18n';
import type { FriendWithStatus } from '@/types/friends.types';
import type { UserProfile } from '@/types/user.types';

const refresh = vi.hoisted(() => vi.fn());
const sendRequest = vi.hoisted(() => vi.fn());
let friendsState: { friends: FriendWithStatus[]; suggested: UserProfile[]; loading: boolean; error: 'errors.generic' | null } = { friends: [], suggested: [], loading: false, error: null };
let guest = false;
vi.mock('@/hooks/useFriends', () => ({
  useFriends: () => ({ ...friendsState, requests: [], sentRequests: [], onlineCount: 0, awayCount: 0, offlineCount: 0, refresh, sendRequest, acceptRequest: vi.fn(), rejectRequest: vi.fn(), cancelRequest: vi.fn(), removeFriend: vi.fn() }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => ({ session: { userId: 'u' }, configured: true, isGuest: guest }) }));
vi.mock('@/hooks/usePlayerName', () => ({ usePlayerName: () => 'nova' }));

import FriendsPage from '../page';

const friend = { friendship: { id: 'f1' }, profile: { id: 'p1', username: 'ada', rating: 1000 }, onlineStatus: 'online' } as unknown as FriendWithStatus;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  friendsState = { friends: [], suggested: [], loading: false, error: null };
  guest = false;
});

it('shows the empty state and Add friend focuses the username field', () => {
  render(<FriendsPage />);
  expect(screen.getByRole('heading', { level: 2, name: 'Every X needs an O' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add friend' }));
  expect(screen.getByLabelText('Username')).toHaveFocus();
});

it('copies the username and confirms it', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  render(<FriendsPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Copy my username' }));
  expect(writeText).toHaveBeenCalledWith('nova');
  await waitFor(() => expect(screen.getByText('Username copied.')).toBeInTheDocument());
});

it('falls back to showing the username when the clipboard fails', async () => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
  render(<FriendsPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Copy my username' }));
  await waitFor(() => expect(screen.getByText('Could not copy. Your username is nova.')).toBeInTheDocument());
});

it('does not offer a username to copy to guests', () => {
  guest = true;
  render(<FriendsPage />);
  expect(screen.getByRole('button', { name: 'Add friend' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Copy my username' })).not.toBeInTheDocument();
});

it('lists suggested players in the main area', () => {
  friendsState.suggested = [{ id: 's1', username: 'grace', rating: 1200 } as UserProfile];
  render(<FriendsPage />);
  expect(screen.getAllByText('grace')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Add grace' }));
  expect(sendRequest).toHaveBeenCalledWith('grace');
});

it('shows a failure with Retry, not the empty design', () => {
  friendsState.error = 'errors.generic';
  render(<FriendsPage />);
  expect(screen.queryByTestId('empty-friends')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refresh).toHaveBeenCalled();
});

it('keeps the list when a refresh fails, and a search without results offers Clear filters', () => {
  friendsState = { ...friendsState, friends: [friend], error: 'errors.generic' };
  render(<FriendsPage />);
  expect(screen.getByText('ada')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search friends'), { target: { value: 'zzz' } });
  expect(screen.queryByTestId('empty-friends')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByText('ada')).toBeInTheDocument();
});
