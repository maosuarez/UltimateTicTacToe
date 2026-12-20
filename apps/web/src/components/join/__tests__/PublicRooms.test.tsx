import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import type { RoomListing } from '@/services/supabase.service';

const push = vi.hoisted(() => vi.fn());
const playNow = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/hooks/usePlayNow', () => ({ usePlayNow: () => playNow }));

const room = (id: string, timeControl: string): RoomListing =>
  ({ id, code: id, hostName: `host-${id}`, hostElo: 0, timeControl, exactTime: null, status: 'waiting', createdAt: new Date().toISOString(), isPublic: true }) as RoomListing;

const svc = vi.hoisted(() => ({
  listWaiting: vi.fn(),
  unsubscribe: vi.fn(),
  onInsert: null as null | ((r: RoomListing) => void),
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    rooms: {
      listWaiting: svc.listWaiting,
      subscribeToWaiting: (insert: (r: RoomListing) => void) => { svc.onInsert = insert; return svc.unsubscribe; },
    },
  },
}));

import { PublicRooms } from '../PublicRooms';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  svc.onInsert = null;
});

const renderRooms = (): void => { render(<PublicRooms nameReady onJoin={vi.fn()} />); };

it('shows the empty state without table headers and with working actions', async () => {
  svc.listWaiting.mockResolvedValue([]);
  renderRooms();
  expect(await screen.findByRole('heading', { name: 'There is a seat waiting' })).toBeInTheDocument();
  expect(document.querySelector('.room-row-head')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Create a public game' }));
  expect(push).toHaveBeenCalledWith('/create');
  fireEvent.click(screen.getByRole('button', { name: 'Play locally' }));
  expect(playNow).toHaveBeenCalled();
});

it('replaces the empty state by itself when a room appears, and cleans up', async () => {
  svc.listWaiting.mockResolvedValue([]);
  const view = render(<PublicRooms nameReady onJoin={vi.fn()} />);
  await screen.findByTestId('empty-rooms');
  act(() => svc.onInsert?.(room('ABC', 'blitz')));
  expect(screen.queryByTestId('empty-rooms')).not.toBeInTheDocument();
  expect(screen.getByText('host-ABC')).toBeInTheDocument();
  expect(document.querySelector('.room-row-head')).not.toBeNull();
  view.unmount();
  expect(svc.unsubscribe).toHaveBeenCalled();
});

it('keeps the filter when a room arrives, and a filter without results offers Clear filters', async () => {
  svc.listWaiting.mockResolvedValue([room('A', 'rapid')]);
  renderRooms();
  await screen.findByText('host-A');
  fireEvent.click(screen.getByRole('button', { name: 'Blitz' }));
  expect(screen.getByTestId('no-results')).toBeInTheDocument();
  expect(screen.queryByTestId('empty-rooms')).not.toBeInTheDocument();
  act(() => svc.onInsert?.(room('B', 'blitz')));
  expect(screen.getByRole('button', { name: 'Blitz' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('host-B')).toBeInTheDocument();
  expect(screen.queryByText('host-A')).not.toBeInTheDocument();
});

it('Clear filters resets the filter and the search', async () => {
  svc.listWaiting.mockResolvedValue([room('A', 'rapid')]);
  renderRooms();
  await screen.findByText('host-A');
  fireEvent.click(screen.getByRole('button', { name: 'Blitz' }));
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByText('host-A')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
});

it('shows a failure with Retry and loads again', async () => {
  svc.listWaiting.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValueOnce([room('A', 'blitz')]);
  renderRooms();
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByTestId('empty-rooms')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('host-A')).toBeInTheDocument();
});

it('keeps listed rooms when a later load fails', async () => {
  svc.listWaiting.mockRejectedValueOnce(new Error('timeout')).mockRejectedValueOnce(new Error('timeout'));
  renderRooms();
  await screen.findByRole('alert');
  act(() => svc.onInsert?.(room('B', 'blitz')));
  expect(screen.getByText('host-B')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.getByText('host-B')).toBeInTheDocument();
});
