import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import type { RemoteMatch } from '@/types/match.types';

const push = vi.hoisted(() => vi.fn());
const playNow = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/hooks/usePlayNow', () => ({ usePlayNow: () => playNow }));
vi.mock('@/components/replay/ReplayThumbnail', () => ({ ReplayThumbnail: () => null }));
let state: { replays: RemoteMatch[]; loading: boolean; error: 'errors.offline' | null } = { replays: [], loading: false, error: null };
vi.mock('@/hooks/useReplays', () => ({ useReplays: () => ({ ...state, refresh }) }));
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => ({ session: { userId: 'u' }, configured: true, isGuest: false }) }));

import ReplaysPage from '../page';

const match = { id: 'm1', playerXId: 'u', playerXName: 'me', playerOName: 'rival', result: 'x_wins', durationSeconds: 60, endedAt: '2026-01-01T00:00:00Z' } as RemoteMatch;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  state = { replays: [], loading: false, error: null };
});

it('shows the empty state with a working Play a game action', () => {
  render(<ReplaysPage />);
  expect(screen.getByRole('heading', { level: 2, name: 'Your best games will live here' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Play a game' }));
  expect(playNow).toHaveBeenCalled();
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
});

it('shows the loading state, not the empty design', () => {
  state = { replays: [], loading: true, error: null };
  render(<ReplaysPage />);
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(screen.queryByTestId('empty-replays')).not.toBeInTheDocument();
});

it('shows a failure with Retry instead of the empty design', () => {
  state = { replays: [], loading: false, error: 'errors.offline' };
  render(<ReplaysPage />);
  expect(screen.queryByTestId('empty-replays')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refresh).toHaveBeenCalled();
});

it('keeps an old list when a refresh fails', () => {
  state = { replays: [match], loading: false, error: 'errors.offline' };
  render(<ReplaysPage />);
  expect(screen.getByText('vs rival')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.queryByTestId('empty-replays')).not.toBeInTheDocument();
});
