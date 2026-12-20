import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

const room = (id: string, timeControl: string, exactTime: string | null) =>
  ({ id, code: id, hostName: id, hostElo: 0, timeControl, exactTime, status: 'waiting', createdAt: new Date().toISOString(), isPublic: true });
vi.mock('@/hooks/usePlayNow', () => ({ usePlayNow: () => vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
const joinRoom = vi.hoisted(() => vi.fn());
const retry = vi.hoisted(() => vi.fn());
let identity: { name: string; status: 'ready' | 'loading' | 'failed'; retry: () => void } = { name: 'nova', status: 'ready', retry };
vi.mock('@/hooks/useOnlineGame', () => ({ useOnlineGame: () => ({ joinRoom }) }));
vi.mock('@/hooks/usePlayerName', () => ({ usePlayerIdentity: () => identity }));
vi.mock('@/hooks/useActiveMatchGuard', () => ({
  useActiveMatchGuard: () => ({ isBlocked: false, closeBlockedModal: vi.fn() }), resumeIfActiveMatchExists: vi.fn(async () => false),
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    rooms: {
      listWaiting: async () => [room('a', 'custom', '7+4'), room('b', 'blitz', null), room('c', 'none', null)],
      subscribeToWaiting: () => () => {},
    },
  },
}));

import JoinPage from '../page';

it('lists the exact time of custom rooms and the class of the others', async () => {
  render(<JoinPage />);
  expect(await screen.findByText('7+4')).toBeInTheDocument();
  expect(screen.getByText('Blitz 5+3')).toBeInTheDocument();
  expect(screen.getByText('No limit')).toBeInTheDocument();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  identity = { name: 'nova', status: 'ready', retry };
});

it('joins a listed room with the username', async () => {
  render(<JoinPage />);
  fireEvent.click(await screen.findByRole('button', { name: /join a/i }));
  await vi.waitFor(() => expect(joinRoom).toHaveBeenCalledWith('a', 'nova'));
});

it('cannot join by list or code while the username loads', async () => {
  identity = { name: 'Player', status: 'loading', retry };
  render(<JoinPage />);
  expect(screen.getByText('Loading your username…')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: /join a/i })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: /join a/i }));
  expect(joinRoom).not.toHaveBeenCalled();
});

it('offers a retry when the username failed to load', () => {
  identity = { name: 'Player', status: 'failed', retry };
  render(<JoinPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(retry).toHaveBeenCalled();
});
