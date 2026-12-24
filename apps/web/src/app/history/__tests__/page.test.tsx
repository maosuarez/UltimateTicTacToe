import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import type { RemoteMatch } from '@/types/match.types';

const playNow = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/usePlayNow', () => ({ usePlayNow: () => playNow }));
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => ({ session: { userId: 'u' }, configured: true }) }));
let state: { matches: RemoteMatch[]; loading: boolean; error: 'errors.generic' | null } = { matches: [], loading: false, error: null };
vi.mock('@/hooks/useMatchHistory', () => ({ useMatchHistory: () => ({ ...state, refresh }) }));

import HistoryPage from '../page';

const match = { id: 'm', playerXId: 'u', playerXName: 'me', playerOName: 'rival', result: 'x_wins', mode: 'online', totalMoves: 9, durationSeconds: 30, endedAt: '2026-01-01T00:00:00Z' } as RemoteMatch;

afterEach(() => { cleanup(); vi.clearAllMocks(); state = { matches: [], loading: false, error: null }; });

it('empty: shows the design and Play a game works', () => {
  render(<HistoryPage />);
  expect(screen.getByTestId('empty-history')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Play a game' }));
  expect(playNow).toHaveBeenCalled();
});

it('failed: Retry instead of the empty design', () => {
  state.error = 'errors.generic';
  render(<HistoryPage />);
  expect(screen.queryByTestId('empty-history')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refresh).toHaveBeenCalled();
});

it('loading: neither empty nor failed', () => {
  state.loading = true;
  render(<HistoryPage />);
  expect(screen.queryByTestId('empty-history')).toBeNull();
  expect(screen.getByRole('status')).toBeInTheDocument();
});

it('keeps the old list on a failed refresh', () => {
  state = { matches: [match], loading: false, error: 'errors.generic' };
  render(<HistoryPage />);
  expect(screen.getByRole('button', { name: /rival/ })).toBeInTheDocument();
  expect(screen.getByRole('alert')).toBeInTheDocument();
});
