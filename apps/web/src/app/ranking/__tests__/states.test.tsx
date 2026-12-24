import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

const playNow = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/usePlayNow', () => ({ usePlayNow: () => playNow }));
vi.mock('@/hooks/usePersonStatus', () => ({ usePersonStatus: () => () => undefined }));
let state: { entries: never[]; loading: boolean; error: 'errors.offline' | null } = { entries: [], loading: false, error: null };
vi.mock('@/hooks/useRanking', () => ({ useRanking: () => ({ ...state, myEntry: null, refresh }) }));

import RankingPage from '../page';

afterEach(() => { cleanup(); vi.clearAllMocks(); state = { entries: [], loading: false, error: null }; });

it('empty: shows the design and its action', () => {
  render(<RankingPage />);
  expect(screen.getByTestId('empty-ranking')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Play a game' }));
  expect(playNow).toHaveBeenCalled();
});

it('failed: Retry, not the empty design', () => {
  state.error = 'errors.offline';
  render(<RankingPage />);
  expect(screen.queryByTestId('empty-ranking')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refresh).toHaveBeenCalled();
});

it('loading: neither', () => {
  state.loading = true;
  render(<RankingPage />);
  expect(screen.queryByTestId('empty-ranking')).toBeNull();
  expect(screen.getByRole('status')).toBeInTheDocument();
});
