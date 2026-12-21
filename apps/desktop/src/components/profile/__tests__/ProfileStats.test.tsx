// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { ProfileStats } from '../ProfileStats';
import type { UserProfile } from '@/types/user.types';

afterEach(cleanup);

const profile: UserProfile = { id: 'u1', username: 'ada', displayName: 'ada', avatarUrl: null, countryCode: null, bio: null, rating: 1337, createdAt: '', updatedAt: '' };

describe('ProfileStats', () => {
  it('keeps the profile rating and shows the failed stats with Retry, never as zeros', () => {
    const onRetryStats = vi.fn();
    render(<ProfileStats profile={profile} stats={null} statsError="errors.offline" onRetryStats={onRetryStats} blueColor="#00f" />);

    expect(screen.getByText('1,337')).toBeInTheDocument();
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.getByText('No connection. Check your network and try again.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetryStats).toHaveBeenCalledTimes(1);
  });

  it('shows real numbers, including real zeros, when the stats loaded', () => {
    render(
      <ProfileStats
        profile={profile}
        stats={{ userId: 'u1', totalMatches: 0, wins: 0, losses: 0, draws: 0, winStreak: 0, bestWinStreak: 0, totalMoves: 0, averageMoveTimeMs: 0, lastMatchAt: null, updatedAt: '' }}
        statsError={null}
        onRetryStats={vi.fn()}
        blueColor="#00f"
      />,
    );

    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});
