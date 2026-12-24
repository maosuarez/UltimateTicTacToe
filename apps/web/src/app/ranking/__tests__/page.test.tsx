import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import '@/services/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { RankingEntry } from '@/types/api.types';

const entry = (rank: number, id: string, name: string): RankingEntry => ({
  rank,
  profile: { id, username: name, rating: 1000 + rank } as RankingEntry['profile'],
  stats: { wins: 1, totalMatches: 2 } as RankingEntry['stats'],
});
const entries = [entry(1, 'me', 'Me'), entry(2, 'f1', 'Friend'), entry(3, 'x', 'Stranger'), entry(4, 'f2', 'Idle')];

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/hooks/usePlayNow', () => ({ usePlayNow: () => vi.fn() }));
vi.mock('@/hooks/useRanking', () => ({ useRanking: () => ({ entries, myEntry: entries[0], loading: false, error: null, refresh: vi.fn() }) }));

import RankingPage from '../page';

afterEach(cleanup);

it('shows the podium, the rest below it and marks the reader', () => {
  render(<RankingPage />);
  expect(screen.getByRole('button', { name: '2. Friend, ELO 1002' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^4.*Idle/ })).toBeInTheDocument();
  expect(screen.getAllByText('YOU')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: /^1\. Me/ }));
  expect(push).toHaveBeenCalledWith('/profile/me');
});
