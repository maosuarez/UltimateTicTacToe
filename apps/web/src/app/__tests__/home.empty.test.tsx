import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

const playNow = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/usePlayNow', () => ({ usePlayNow: () => playNow }));
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => ({ session: { userId: 'u' }, configured: true }) }));
vi.mock('@/components/game/MetaBoard', () => ({ MetaBoard: () => null }));
vi.mock('@/components/home/DesktopInstallBanner', () => ({ DesktopInstallBanner: () => null }));
const base = {
  profile: { id: 'u', username: 'nova', rating: 1000 }, stats: null, globalRanking: [], recentMatches: [],
  weeklyPlaySeconds: 0, loading: false, error: null as string | null, rankingStatus: 'ready' as 'loading' | 'ready' | 'error',
};
let current = base;
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: () => current }));

import HomePage from '../page';

afterEach(() => { cleanup(); vi.clearAllMocks(); current = base; });

it('shows compact empty states for recent matches and the ranking, with a working action', () => {
  render(<HomePage />);
  expect(screen.getByTestId('empty-recent')).toBeInTheDocument();
  expect(screen.getByTestId('empty-home-ranking')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Play a game' }));
  expect(playNow).toHaveBeenCalled();
});

it('a failed load is not the empty design', () => {
  current = { ...base, error: 'Failed to fetch', rankingStatus: 'error' };
  render(<HomePage />);
  expect(screen.queryByTestId('empty-recent')).toBeNull();
  expect(screen.queryByTestId('empty-home-ranking')).toBeNull();
  expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(2);
});
