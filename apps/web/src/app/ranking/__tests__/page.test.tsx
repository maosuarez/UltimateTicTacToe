import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import '@/services/i18n';
import { cleanup, render } from '@testing-library/react';
import type { RankingEntry } from '@/types/api.types';

const entry = (rank: number, id: string, name: string): RankingEntry => ({
  rank,
  profile: { id, username: name, rating: 1000 + rank } as RankingEntry['profile'],
  stats: { wins: 1, totalMatches: 2 } as RankingEntry['stats'],
});
const entries = [entry(1, 'me', 'Me'), entry(2, 'f1', 'Friend'), entry(3, 'x', 'Stranger'), entry(4, 'f2', 'Idle')];

vi.mock('@/hooks/usePlayNow', () => ({ usePlayNow: () => vi.fn() }));
vi.mock('@/hooks/useRanking', () => ({ useRanking: () => ({ entries, myEntry: entries[0], loading: false, error: null, refresh: vi.fn() }) }));

import { useFriendsStore } from '@/stores/friends.store';
import { useUserStore } from '@/stores/userStore';
import RankingPage from '../page';

afterEach(() => {
  cleanup();
  useFriendsStore.setState({ presence: {} });
  useUserStore.setState({ session: null });
});

it('shows a dot only for the user and friends with a known status', () => {
  useUserStore.setState({ session: { userId: 'me' } as never });
  useFriendsStore.setState({ presence: { f1: 'away' } });
  const { container } = render(<RankingPage />);
  // Avatar renders the dot as an absolutely positioned span with a status colour.
  const dots = [...container.querySelectorAll<HTMLElement>('span[style*="position: absolute"][style*="border-radius: 50%"]')];
  expect(dots.map((d) => d.style.background)).toEqual(['var(--green)', 'var(--amber)']);
});
