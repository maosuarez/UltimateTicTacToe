// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import type { RoomListing } from '@/types/api.types';

const room = (id: string, timeControl: RoomListing['timeControl']): RoomListing =>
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

const navigate = vi.fn();
const view = () => render(<PublicRooms navigate={navigate} joinReady onJoin={vi.fn()} />);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  svc.onInsert = null;
});

it('shows the empty state without table headers, and its actions open real screens', async () => {
  svc.listWaiting.mockResolvedValue([]);
  view();
  expect(await screen.findByRole('heading', { name: 'There is a seat waiting' })).toBeInTheDocument();
  expect(screen.queryByText('Players')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Create a public game' }));
  expect(navigate).toHaveBeenCalledWith('create');
  fireEvent.click(screen.getByRole('button', { name: 'Play locally' }));
  expect(navigate).toHaveBeenCalledWith('game');
});

it('a room appearing while the empty state shows replaces it, filters stay, cleanup runs', async () => {
  svc.listWaiting.mockResolvedValue([]);
  const r = view();
  await screen.findByTestId('empty-rooms');
  fireEvent.click(screen.getByRole('button', { name: 'Blitz' }));
  act(() => svc.onInsert?.(room('ABC', 'blitz')));
  expect(screen.queryByTestId('empty-rooms')).toBeNull();
  expect(screen.getByText('host-ABC')).toBeInTheDocument();
  expect(screen.getByText('Players')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Blitz' })).toHaveAttribute('aria-pressed', 'true');
  r.unmount();
  expect(svc.unsubscribe).toHaveBeenCalled();
});

it('a filter without results offers Clear filters instead of the empty design', async () => {
  svc.listWaiting.mockResolvedValue([room('A', 'rapid')]);
  view();
  await screen.findByText('host-A');
  fireEvent.click(screen.getByRole('button', { name: 'Blitz' }));
  expect(screen.getByTestId('no-results')).toBeInTheDocument();
  expect(screen.queryByTestId('empty-rooms')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByText('host-A')).toBeInTheDocument();
});

it('a failed load shows Retry, never the empty design, and keeps rooms that arrived live', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  svc.listWaiting.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce([room('B', 'blitz'), room('A', 'blitz')]);
  view();
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByTestId('empty-rooms')).toBeNull();
  act(() => svc.onInsert?.(room('B', 'blitz')));
  expect(screen.getByText('host-B')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('host-A')).toBeInTheDocument();
  expect(screen.getByText('host-B')).toBeInTheDocument();
});
