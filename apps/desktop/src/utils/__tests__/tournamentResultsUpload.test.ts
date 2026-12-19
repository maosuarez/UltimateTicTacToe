import { describe, expect, it } from 'vitest';
import type { TournamentModelStanding, TournamentSummary } from '@ultimate-tricki/types';
import { buildResultsUpload, describeBuildError, describeSubmitError } from '@/utils/tournamentResultsUpload';

const H1 = 'a'.repeat(64);
const H2 = 'b'.repeat(64);

function standing(modelId: string, name: string, userId: string | null, wins: number, losses: number, draws = 0): TournamentModelStanding {
  return { modelId, name, signedBy: userId === null ? null : { user_id: userId, display_name: `${name} owner` }, wins, losses, draws };
}

/** A round-robin of 10-game series. */
function summary(standings: TournamentModelStanding[]): TournamentSummary {
  const n = standings.length;
  return { tournamentId: 't-1', outcome: 'completed', gamesPerPairing: 10, totalMatches: (10 * n * (n - 1)) / 2, standings, matches: [] };
}

describe('buildResultsUpload', () => {
  it('maps a summary of signed, registered models to the upload payload', () => {
    const result = buildResultsUpload(
      summary([standing(H1, 'One', 'u1', 10, 0), standing(H2, 'Two', 'u2', 0, 10)]),
      new Set([H1, H2]),
    );

    expect(result).toEqual({
      ok: true,
      payload: {
        tournamentId: 't-1',
        gamesPerPairing: 10,
        totalMatches: 10,
        standings: [
          { modelHash: H1, creatorUserId: 'u1', name: 'One', wins: 10, losses: 0, draws: 0 },
          { modelHash: H2, creatorUserId: 'u2', name: 'Two', wins: 0, losses: 10, draws: 0 },
        ],
      },
    });
  });

  it('never uploads a cancelled tournament', () => {
    const cancelled: TournamentSummary = {
      ...summary([standing(H1, 'One', 'u1', 4, 0), standing(H2, 'Two', 'u2', 0, 4)]), outcome: 'cancelled',
    };
    expect(buildResultsUpload(cancelled, new Set([H1, H2]))).toEqual({ ok: false, error: { kind: 'cancelled' } });
    expect(describeBuildError({ kind: 'cancelled' })).toContain('cancelled');
  });

  it('rejects when any standing is unsigned and names the models', () => {
    const result = buildResultsUpload(
      summary([standing(H1, 'One', 'u1', 10, 0), standing(H2, 'Anon', null, 0, 10)]),
      new Set([H1, H2]),
    );

    expect(result).toEqual({ ok: false, error: { kind: 'unsigned_models', names: ['Anon'] } });
  });

  it('rejects when a model is not registered online and names it', () => {
    const result = buildResultsUpload(
      summary([standing(H1, 'One', 'u1', 10, 0), standing(H2, 'Local', 'u2', 0, 10)]),
      new Set([H1]),
    );

    expect(result).toEqual({ ok: false, error: { kind: 'unregistered_models', names: ['Local'] } });
  });

  it('reports unsigned models before unregistered ones', () => {
    const result = buildResultsUpload(
      summary([standing(H1, 'One', 'u1', 10, 0), standing(H2, 'Anon', null, 0, 10)]),
      new Set<string>(),
    );

    expect(result).toMatchObject({ ok: false, error: { kind: 'unsigned_models' } });
  });
});

describe('error text', () => {
  it('describes build errors with the model names', () => {
    expect(describeBuildError({ kind: 'unsigned_models', names: ['A', 'B'] })).toContain('A, B');
    expect(describeBuildError({ kind: 'unregistered_models', names: ['A'] })).toContain('not registered');
  });

  it('maps server codes to friendly text and never shows unknown database text', () => {
    expect(describeSubmitError({ code: 'P0001', message: 'CREATOR_MISMATCH' })).toMatch(/different creator/);
    expect(describeSubmitError({ code: 'P0001', message: 'TOURNAMENT_ALREADY_SUBMITTED' })).toMatch(/already uploaded/);
    expect(describeSubmitError({ code: 'UNKNOWN', message: 'Failed to fetch' })).toBe('No connection. Check your network and try again.');
    expect(describeSubmitError({ code: '42501', message: 'new row violates row-level security policy' })).toBe('Something went wrong. Try again.');
  });
});
