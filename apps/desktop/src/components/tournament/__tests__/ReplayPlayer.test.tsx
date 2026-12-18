// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@/services/i18n';
import type { TournamentMatchReplay } from '@ultimate-tricki/types';

const getMatchReplay = vi.fn();
vi.mock('@/services/native/tournament.service', () => ({
  tournamentService: { getMatchReplay: (id: string) => getMatchReplay(id) },
}));

import { ReplayPlayer } from '../ReplayPlayer';

afterEach(cleanup);

async function show(overrides: Partial<TournamentMatchReplay>): Promise<void> {
  getMatchReplay.mockResolvedValue({
    id: 'm1', tournamentId: 't1', modelXId: 'a', modelOId: 'b', result: 'draw',
    moves: [{ sb: 4, cell: 0, player: 'X' }], seed: 7, budgetVersion: 1, timedOut: false, ...overrides,
  } satisfies TournamentMatchReplay);
  render(<ReplayPlayer matchId="m1" modelXName="Alpha" modelOName="Beta" blueColor="#00f" redColor="#f00" />);
  await screen.findByTestId('replay-player');
}

describe('ReplayPlayer', () => {
  it('shows no badge for a reproducible game', async () => {
    await show({});
    expect(screen.queryByTestId('not-reproducible')).toBeNull();
  });

  it('marks a replay recorded before seeds as not reproducible', async () => {
    await show({ seed: null, budgetVersion: null });
    expect(screen.getByTestId('not-reproducible')).toHaveTextContent(/Not reproducible.*seed/);
  });

  it('marks a game with a move cut by the time limit as not reproducible', async () => {
    await show({ timedOut: true });
    expect(screen.getByTestId('not-reproducible')).toHaveTextContent(/Not reproducible.*time limit/);
  });
});
