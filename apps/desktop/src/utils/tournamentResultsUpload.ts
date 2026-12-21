// tournamentResultsUpload.ts — pure helpers for uploading tournament standings:
// turn a TournamentSummary into the server payload, refuse summaries that can
// never pass server validation (unsigned or not-yet-registered models), and
// word errors for the user. The server stays authoritative
// (submit_tournament_results, supabase/migrations/20260921000002_tournament_results.sql
// and 20260924000001_tournament_series.sql: totals are checked against a
// round-robin of series of `gamesPerPairing` games).

import i18n from '@/services/i18n';
import { readableError } from './readableError';
import type { TournamentResultsUpload, TournamentStandingUpload, TournamentSummary } from '@ultimate-tricki/types';

export type BuildResultsUploadError =
  /** Partial standings are never uploaded. */
  | { kind: 'cancelled' }
  /** These models carry no `signed_by`, so no creator can be attributed. */
  | { kind: 'unsigned_models'; names: string[] }
  /** These models are not registered with the server (saved only on this device, or unknown locally). */
  | { kind: 'unregistered_models'; names: string[] };

export type BuildResultsUploadResult =
  | { ok: true; payload: TournamentResultsUpload }
  | { ok: false; error: BuildResultsUploadError };

/**
 * `registeredHashes` are the hashes known to be registered with the server
 * (e.g. local models with `registeredRemotely`). A standing's `modelId` is its
 * model's hash, so no other lookup is needed. Unsigned models are reported
 * first because registering cannot fix them.
 */
export function buildResultsUpload(
  summary: TournamentSummary,
  registeredHashes: ReadonlySet<string>,
): BuildResultsUploadResult {
  if (summary.outcome === 'cancelled') return { ok: false, error: { kind: 'cancelled' } };

  const standings: TournamentStandingUpload[] = [];
  const unsigned: string[] = [];
  const unregistered: string[] = [];

  for (const s of summary.standings) {
    if (s.signedBy === null) {
      unsigned.push(s.name);
      continue;
    }
    if (!registeredHashes.has(s.modelId)) unregistered.push(s.name);
    standings.push({
      modelHash: s.modelId,
      creatorUserId: s.signedBy.user_id,
      name: s.name,
      wins: s.wins,
      losses: s.losses,
      draws: s.draws,
    });
  }

  if (unsigned.length > 0) return { ok: false, error: { kind: 'unsigned_models', names: unsigned } };
  if (unregistered.length > 0) return { ok: false, error: { kind: 'unregistered_models', names: unregistered } };
  return {
    ok: true,
    payload: {
      tournamentId: summary.tournamentId,
      gamesPerPairing: summary.gamesPerPairing,
      totalMatches: summary.totalMatches,
      standings,
    },
  };
}

export function describeBuildError(error: BuildResultsUploadError): string {
  if (error.kind === 'cancelled') return i18n.t('tournamentErrors.upload.cancelled');
  const list = error.names.join(', ');
  return i18n.t(error.kind === 'unsigned_models' ? 'tournamentErrors.upload.unsigned' : 'tournamentErrors.upload.unregistered', { list });
}

const SUBMIT_ERROR_CODES: ReadonlySet<string> = new Set([
  'NOT_AUTHENTICATED', 'INVALID_PAYLOAD', 'UNREGISTERED_MODEL', 'CREATOR_MISMATCH', 'TOURNAMENT_ALREADY_SUBMITTED',
]);

/** Friendly text for whatever `supabaseService.tournaments.submitResults` rejected with. */
export function describeSubmitError(err: unknown): string {
  const message = err !== null && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
    ? err.message
    : String(err);
  return SUBMIT_ERROR_CODES.has(message) ? i18n.t(`tournamentErrors.upload.${message}`) : readableError(err);
}
