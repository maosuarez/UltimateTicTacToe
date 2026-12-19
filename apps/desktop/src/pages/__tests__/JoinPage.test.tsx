// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const room = (id: string, timeControl: string, exactTime: string | null) =>
  ({ id, code: id, hostName: id, hostElo: 0, timeControl, exactTime, status: 'waiting', createdAt: new Date().toISOString(), isPublic: true });
vi.mock('@/hooks/useActiveMatchGuard', () => ({
  useActiveMatchGuard: () => ({ isBlocked: false, closeBlockedModal: vi.fn() }), resumeIfActiveMatchExists: vi.fn(),
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    rooms: {
      listWaiting: async () => [room('a', 'custom', '7+4'), room('b', 'blitz', null), room('c', 'none', null)],
      subscribeToWaiting: () => () => {},
    },
  },
}));

import '@/services/i18n';
import { useUserStore } from '../../stores/userStore';
import { ViewJoin } from '../JoinPage';

afterEach(() => { cleanup(); useUserStore.setState({ profile: null, isGuest: false, error: null, isLoading: false }); });

it('lists the exact time of custom rooms and the class of the others', async () => {
  render(<ViewJoin navigate={vi.fn()} blueColor="#00f" redColor="#f00" />);
  expect(await screen.findByText('7+4')).toBeInTheDocument();
  expect(screen.getByText('Blitz 5+3')).toBeInTheDocument();
  expect(screen.getByText('No limit')).toBeInTheDocument();
});

const roomJoin = async (): Promise<HTMLElement> => {
  await screen.findByText('7+4');
  return screen.getByRole('button', { name: 'Join c' });
};

const known = (): void => useUserStore.setState({ profile: { username: 'nova' } as never, isGuest: false });

it('joins with the name once the profile is known', async () => {
  known();
  const onJoinRoom = vi.fn();
  render(<ViewJoin navigate={vi.fn()} blueColor="#00f" redColor="#f00" playerName="nova" onJoinRoom={onJoinRoom} />);
  fireEvent.click(await roomJoin());
  await vi.waitFor(() => expect(onJoinRoom).toHaveBeenCalledWith('c', 'nova'));
});

it('cannot join from the list while the profile loads, and shows a notice', async () => {
  useUserStore.setState({ profile: null, isGuest: false, isLoading: true, error: null });
  const onJoinRoom = vi.fn();
  render(<ViewJoin navigate={vi.fn()} blueColor="#00f" redColor="#f00" playerName="Player" onJoinRoom={onJoinRoom} />);
  expect(screen.getByText('Loading your username…')).toBeInTheDocument();
  const join = (await roomJoin()) as HTMLElement;
  expect(join).toBeDisabled();
  fireEvent.click(join);
  expect(onJoinRoom).not.toHaveBeenCalled();
});

it('offers Retry after a failed read', () => {
  const fetchProfile = vi.fn(async () => {});
  useUserStore.setState({ profile: null, isGuest: false, error: 'offline', session: { userId: 'u1' } as never, fetchProfile });
  render(<ViewJoin navigate={vi.fn()} blueColor="#00f" redColor="#f00" />);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(fetchProfile).toHaveBeenCalledWith('u1');
});

it('never blocks a guest', async () => {
  useUserStore.setState({ profile: null, isGuest: true });
  render(<ViewJoin navigate={vi.fn()} blueColor="#00f" redColor="#f00" playerName="Guest_1" onJoinRoom={vi.fn()} />);
  expect((await roomJoin())).toBeEnabled();
  expect(screen.queryByText('Loading your username…')).not.toBeInTheDocument();
});
