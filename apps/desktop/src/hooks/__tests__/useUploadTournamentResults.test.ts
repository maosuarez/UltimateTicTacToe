import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TournamentSummary } from '@ultimate-tricki/types';

const submitResults = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { tournaments: { submitResults: (...args: unknown[]) => submitResults(...args) } },
}));

import { uploadTournamentSummary } from '@/hooks/useUploadTournamentResults';

const H1 = 'a'.repeat(64);
const H2 = 'b'.repeat(64);

const summary: TournamentSummary = {
  tournamentId: 't-1',
  outcome: 'completed',
  gamesPerPairing: 10,
  totalMatches: 10,
  matches: [],
  standings: [
    { modelId: H1, name: 'One', signedBy: { user_id: 'u1', display_name: 'U1' }, wins: 10, losses: 0, draws: 0 },
    { modelId: H2, name: 'Two', signedBy: { user_id: 'u2', display_name: 'U2' }, wins: 0, losses: 10, draws: 0 },
  ],
};

beforeEach(() => {
  submitResults.mockReset();
});

describe('uploadTournamentSummary', () => {
  it('submits the built payload and reports success', async () => {
    submitResults.mockResolvedValue({});

    const outcome = await uploadTournamentSummary(summary, new Set([H1, H2]));

    expect(outcome).toEqual({ ok: true });
    expect(submitResults).toHaveBeenCalledWith(expect.objectContaining({
      tournamentId: 't-1',
      gamesPerPairing: 10,
      totalMatches: 10,
      standings: [expect.objectContaining({ modelHash: H1, creatorUserId: 'u1' }), expect.objectContaining({ modelHash: H2, creatorUserId: 'u2' })],
    }));
  });

  it('does not call the server when a model is not registered', async () => {
    const outcome = await uploadTournamentSummary(summary, new Set([H1]));

    expect(outcome).toMatchObject({ ok: false, error: expect.stringContaining('Two') });
    expect(submitResults).not.toHaveBeenCalled();
  });

  it('does not call the server when the tournament was cancelled', async () => {
    const outcome = await uploadTournamentSummary({ ...summary, outcome: 'cancelled' }, new Set([H1, H2]));

    expect(outcome).toMatchObject({ ok: false, error: expect.stringContaining('cancelled') });
    expect(submitResults).not.toHaveBeenCalled();
  });

  it('does not call the server when a model is unsigned', async () => {
    const unsigned: TournamentSummary = {
      ...summary,
      standings: [{ ...summary.standings[0], signedBy: null }, summary.standings[1]],
    };

    const outcome = await uploadTournamentSummary(unsigned, new Set([H1, H2]));

    expect(outcome).toMatchObject({ ok: false, error: expect.stringContaining('unsigned') });
    expect(submitResults).not.toHaveBeenCalled();
  });

  it('maps a server rejection to friendly text', async () => {
    submitResults.mockRejectedValue({ code: 'P0001', message: 'CREATOR_MISMATCH', details: null, hint: null });

    const outcome = await uploadTournamentSummary(summary, new Set([H1, H2]));

    expect(outcome).toEqual({ ok: false, error: expect.stringMatching(/different creator/) });
  });

  it('maps a network failure without throwing', async () => {
    submitResults.mockRejectedValue({ code: 'UNKNOWN', message: 'Failed to fetch', details: null, hint: null });

    const outcome = await uploadTournamentSummary(summary, new Set([H1, H2]));

    expect(outcome).toEqual({ ok: false, error: 'No connection. Check your network and try again.' });
  });
});
