// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@/services/i18n';
import type { RankingEntry } from '@/types/api.types';

const getGlobalRanking = vi.fn<(limit: number) => Promise<RankingEntry[]>>();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    auth: { getCurrentSession: async () => null, onAuthStateChange: () => () => {}, signOut: async () => {} },
    stats: { getGlobalRanking: (limit: number) => getGlobalRanking(limit) },
  },
}));

const { useUserStore } = await import('@/stores/userStore');
const { ViewDashboard } = await import('../HomePage');

const entry: RankingEntry = {
  rank: 1,
  profile: { id: 'p1', username: 'Ada', displayName: 'Ada', avatarUrl: null, countryCode: null, bio: null, rating: 1500, createdAt: '', updatedAt: '' },
  stats: { userId: 'p1', totalMatches: 4, wins: 3, losses: 1, draws: 0, winStreak: 2, bestWinStreak: 2, totalMoves: 40, averageMoveTimeMs: 900, lastMatchAt: null, updatedAt: '' },
};

function renderHome(): void {
  render(<ViewDashboard navigate={vi.fn()} blueColor="#00f" redColor="#f00" onSelectReplay={vi.fn()} />);
}

beforeEach(() => {
  getGlobalRanking.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  useUserStore.setState({ globalRanking: [], rankingStatus: 'idle', rankingError: null, profile: null, stats: null });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Home ranking card', () => {
  it('says the request timed out, without raw database text, and offers Retry', async () => {
    getGlobalRanking.mockRejectedValueOnce({ code: '57014', message: 'canceling statement due to statement timeout' });
    renderHome();

    expect(await screen.findByText('The request took too long. Try again.')).toBeInTheDocument();
    expect(screen.queryByText(/statement timeout/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('says there is no connection when the network is unreachable', async () => {
    getGlobalRanking.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    renderHome();

    expect(await screen.findByText('No connection. Check your network and try again.')).toBeInTheDocument();
  });

  it('Retry fetches the ranking again and replaces the failure with the list', async () => {
    getGlobalRanking.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce([entry]);
    renderHome();

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(screen.getByText('Ada')).toBeInTheDocument());
    expect(getGlobalRanking).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('tells an empty ranking apart from a failed one', async () => {
    getGlobalRanking.mockResolvedValueOnce([]);
    renderHome();

    expect(await screen.findByText('The board is empty')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});

describe('Home recent matches', () => {
  it('shows the failure with Retry instead of the empty design', async () => {
    const getUserMatches = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce([]);
    const { supabaseService } = await import('@/services/supabase.service');
    Object.assign(supabaseService, { matches: { getUserMatches } });
    getGlobalRanking.mockResolvedValue([]);
    useUserStore.setState({ session: { userId: 'u1', email: '', isAnonymous: false } as never });
    renderHome();
    await useUserStore.getState().fetchRecentMatches('u1');

    expect(await screen.findByText('No connection. Check your network and try again.')).toBeInTheDocument();
    expect(screen.queryByText('Your first match is waiting')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Retry' })[0]);
    await waitFor(() => expect(screen.getByText('Your first match is waiting')).toBeInTheDocument());
    expect(getUserMatches).toHaveBeenCalledTimes(2);
  });
});
