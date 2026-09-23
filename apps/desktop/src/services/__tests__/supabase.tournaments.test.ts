import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TournamentResultsUpload } from '@ultimate-tricki/types';

const rpc = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc }) }));
vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');

const payload: TournamentResultsUpload = {
  tournamentId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  gamesPerPairing: 10,
  totalMatches: 10,
  standings: [
    { modelHash: 'a'.repeat(64), creatorUserId: 'u1', name: 'One', wins: 10, losses: 0, draws: 0 },
    { modelHash: 'b'.repeat(64), creatorUserId: 'u2', name: 'Two', wins: 0, losses: 10, draws: 0 },
  ],
};

const serverRecord = {
  tournament_id: payload.tournamentId,
  submitted_at: '2026-09-21T10:00:00Z',
  total_matches: 10,
  standings: [
    { model_hash: 'a'.repeat(64), creator_user_id: 'u1', name: 'One', wins: 10, losses: 0, draws: 0 },
    { model_hash: 'b'.repeat(64), creator_user_id: 'u2', name: 'Two', wins: 0, losses: 10, draws: 0 },
  ],
};

beforeEach(() => {
  rpc.mockReset();
});

describe('supabaseService.tournaments.submitResults', () => {
  it('sends the snake_case payload to submit_tournament_results and maps the stored record', async () => {
    rpc.mockResolvedValue({ data: serverRecord, error: null });

    const result = await supabaseService.tournaments.submitResults(payload);

    expect(rpc).toHaveBeenCalledWith('submit_tournament_results', {
      p_payload: {
        tournament_id: payload.tournamentId,
        games_per_pairing: 10,
        total_matches: 10,
        standings: [
          { model_hash: 'a'.repeat(64), creator_user_id: 'u1', name: 'One', wins: 10, losses: 0, draws: 0 },
          { model_hash: 'b'.repeat(64), creator_user_id: 'u2', name: 'Two', wins: 0, losses: 10, draws: 0 },
        ],
      },
    });
    expect(result).toEqual({
      tournamentId: payload.tournamentId,
      submittedAt: '2026-09-21T10:00:00Z',
      totalMatches: 10,
      standings: payload.standings,
    });
  });

  it.each([
    'NOT_AUTHENTICATED',
    'INVALID_PAYLOAD',
    'UNREGISTERED_MODEL',
    'CREATOR_MISMATCH',
    'TOURNAMENT_ALREADY_SUBMITTED',
  ])('rejects with a normalised SupabaseError carrying %s as message', async (code) => {
    rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: code, details: null, hint: null } });

    await expect(supabaseService.tournaments.submitResults(payload)).rejects.toEqual({
      code: 'P0001', message: code, details: null, hint: null,
    });
  });

  it('rejects an unexpected payload instead of returning garbage', async () => {
    rpc.mockResolvedValue({ data: { ...serverRecord, standings: [{ model_hash: 1 }] }, error: null });

    await expect(supabaseService.tournaments.submitResults(payload)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('rejects on a network failure with a normalised SupabaseError', async () => {
    rpc.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));

    const caught = await supabaseService.tournaments.submitResults(payload).catch((err: unknown) => err);

    expect(caught).toEqual({ code: 'UNKNOWN', message: 'Failed to fetch', details: null, hint: null });
  });
});
