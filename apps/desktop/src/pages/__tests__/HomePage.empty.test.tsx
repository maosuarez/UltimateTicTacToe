// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import type { RemoteMatch } from '@/types/match.types';
import type { UserProfile, UserStats } from '@/types/user.types';

const base = {
  profile: { id: 'me', username: 'nova', rating: 1200 } as UserProfile,
  stats: { totalMatches: 1, wins: 1, winStreak: 1, totalMoves: 10, averageMoveTimeMs: 1000, lastMatchAt: null } as unknown as UserStats,
  globalRanking: [], recentMatches: [] as RemoteMatch[], isLoading: false,
  profileError: null, statsError: null, rankingStatus: 'ready', rankingError: null, recentStatus: 'ready', recentError: null,
  retryRecent: vi.fn(), retryProfile: vi.fn(), retryStats: vi.fn(), retryRanking: vi.fn(),
};
let current: typeof base = base;
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: () => current }));
vi.mock('@/components/game/MetaBoard', () => ({ MetaBoard: () => null }));

const { ViewDashboard } = await import('../HomePage');
const navigate = vi.fn();
const view = (): void => { render(<ViewDashboard navigate={navigate} blueColor="#00f" redColor="#f00" onSelectReplay={vi.fn()} />); };

afterEach(() => { cleanup(); vi.clearAllMocks(); current = base; });

describe('Home empty states', () => {
  it('shows the compact empty state for recent matches with a working action', () => {
    view();
    expect(screen.getByTestId('empty-recent')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play a game' }));
    expect(navigate).toHaveBeenCalledWith('game');
    expect(screen.getByTestId('empty-home-ranking')).toBeInTheDocument();
  });

  it('does not print "undefined last match" when the rating change is missing', () => {
    const match = { id: 'm', playerXId: 'me', playerOId: 'op', playerXName: 'nova', playerOName: 'x', result: 'x_wins', mode: 'online', totalMoves: 9, durationSeconds: 30, createdAt: new Date().toISOString() } as unknown as RemoteMatch;
    current = { ...base, recentMatches: [match] };
    view();
    expect(screen.queryByText(/undefined/)).toBeNull();
    expect(screen.getByText('current rating')).toBeInTheDocument();
  });

  it('keeps the rating change when there is one', () => {
    const match = { id: 'm', playerXId: 'me', ratingChangeX: 8, playerOName: 'x', result: 'x_wins', mode: 'online', totalMoves: 9, durationSeconds: 30, createdAt: new Date().toISOString() } as unknown as RemoteMatch;
    current = { ...base, recentMatches: [match] };
    view();
    expect(screen.getByText('+8 last match')).toBeInTheDocument();
  });
});
