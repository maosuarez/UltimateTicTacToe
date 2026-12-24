// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@/services/i18n';
import type { FriendWithStatus } from '@/types/friends.types';
import { NavFriends } from '../NavFriends';

afterEach(cleanup);

it('shows the compact empty state with an action that opens Friends', () => {
  const navigate = vi.fn();
  render(<NavFriends friends={[]} loading={false} error={null} onRetry={vi.fn()} navigate={navigate} onViewProfile={vi.fn()} />);
  expect(screen.getByTestId('empty-nav-friends')).toBeInTheDocument();
  expect(screen.queryByRole('heading')).toBeNull();
  fireEvent.click(within(screen.getByTestId('empty-nav-friends')).getByRole('button', { name: 'Add friend' }));
  expect(navigate).toHaveBeenCalledWith('friends');
});

it('shows a failure with Retry instead of the empty design', () => {
  const onRetry = vi.fn();
  render(<NavFriends friends={[]} loading={false} error="errors.offline" onRetry={onRetry} navigate={vi.fn()} onViewProfile={vi.fn()} />);
  expect(screen.queryByTestId('empty-nav-friends')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalled();
});

const friend = (id: string, onlineStatus: 'online' | 'offline'): FriendWithStatus => ({
  friendship: { id: `f-${id}`, requesterId: 'me', addresseeId: id, status: 'accepted', createdAt: '', updatedAt: '' },
  profile: { id, username: id, displayName: id, avatarUrl: null, countryCode: null, bio: null, rating: 1000, createdAt: '', updatedAt: '' },
  onlineStatus,
});

it('opens a friend profile, and offers a challenge only to those online', () => {
  const onViewProfile = vi.fn();
  render(<NavFriends friends={[friend('ana', 'offline'), friend('beto', 'online')]} loading={false} error={null} onRetry={vi.fn()} navigate={vi.fn()} onViewProfile={onViewProfile} />);
  fireEvent.click(screen.getByRole('button', { name: /profile.*ana/i }));
  expect(onViewProfile).toHaveBeenCalledWith('ana');
  expect(screen.getAllByRole('button', { name: /^Challenge/ })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: /^Challenge beto/ }));
  expect(screen.getByRole('dialog')).toHaveTextContent('beto');
});
