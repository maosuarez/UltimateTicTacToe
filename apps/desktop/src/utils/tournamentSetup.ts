// tournamentSetup.ts — pure helpers for choosing tournament participants and
// wording tournament errors.

import i18n from '@/services/i18n';
import { readableError } from './readableError';
import { errorKeyOf } from './errorMessage';
import { ONLINE_TOURNAMENT_LIMITS, SERIES_LIMITS, TOURNAMENT_LIMITS } from '@ultimate-tricki/types';
import type { OnlineTournamentErrorCode } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';

/**
 * Whether a local model's results can be uploaded:
 * - `registered`: signed and registered online.
 * - `unregistered`: signed, but the server never confirmed its registration.
 * - `unsigned`: no `signed_by` in the IR, so no creator can be attributed.
 * Unsigned and unregistered models can still play; only their upload is refused.
 */
export type UploadEligibility = 'registered' | 'unregistered' | 'unsigned';

export function uploadEligibility(model: LocalModel): UploadEligibility {
  let signed = false;
  try {
    const ir: unknown = JSON.parse(model.irJson);
    signed = typeof ir === 'object' && ir !== null && 'signed_by' in ir && ir.signed_by !== null;
  } catch {
    signed = false;
  }
  if (!signed) return 'unsigned';
  return model.registeredRemotely ? 'registered' : 'unregistered';
}

/** null when `count` is a legal number of participants, otherwise what the user should do. */
export function validateModelCount(count: number): string | null {
  const { minModels, maxModels } = TOURNAMENT_LIMITS;
  if (count < minModels) return i18n.t('tournamentErrors.atLeast', { min: minModels, count });
  if (count > maxModels) return i18n.t('tournamentErrors.atMost', { max: maxModels, count });
  return null;
}

/** A whole number typed in a numeric input, or null when it is not one. */
export function parseWholeNumber(raw: string): number | null {
  return /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : null;
}

/** null when `raw` is a legal series length (SERIES_LIMITS), otherwise what the user should do. */
export function validateGamesPerPairing(raw: string): string | null {
  const n = parseWholeNumber(raw);
  const { min, max } = SERIES_LIMITS;
  return n === null || n < min || n > max ? i18n.t('tournamentErrors.gamesRange', { min, max }) : null;
}

/** null when `raw` is a legal absence timeout in minutes, otherwise what the user should do. */
export function validateAbsenceTimeout(raw: string): string | null {
  const n = parseWholeNumber(raw);
  const { min, max } = ONLINE_TOURNAMENT_LIMITS.absenceTimeoutMinutes;
  return n === null || n < min || n > max ? i18n.t('tournamentErrors.timeoutRange', { min, max }) : null;
}

/** Friendly wording for whatever `run_local_tournament` (or the transport) rejected with. */
export function describeTournamentError(err: unknown): string {
  const raw = typeof err === 'string' ? err : err instanceof Error ? err.message : String(err);
  console.error('[tournament] run failed:', err);
  // The engine words its details in English: the screen only names the cause it can translate.
  const key = errorKeyOf(raw);
  return i18n.t(key === 'errors.generic' ? 'tournamentErrors.failed' : key);
}

const ONLINE_ERROR_CODES: Record<OnlineTournamentErrorCode, true> = {
  NOT_AUTHENTICATED: true,
  INVALID_TOURNAMENT: true,
  TOURNAMENT_NOT_FOUND: true,
  TOURNAMENT_NOT_OPEN: true,
  TOURNAMENT_FULL: true,
  DUPLICATE_PARTICIPANT: true,
  UNREGISTERED_MODEL: true,
  MODEL_NOT_OWNED: true,
  MODEL_RETIRED: true,
  NOT_HOST: true,
  NOT_ENOUGH_PARTICIPANTS: true,
  TOURNAMENT_NOT_IN_PROGRESS: true,
  INVALID_PAIRING: true,
  SIGNATURE_MISMATCH: true,
  NOT_AUTHORIZED_REPORTER: true,
  INVALID_REPORT: true,
  MATCH_ALREADY_REPORTED: true,
  TOURNAMENT_FINISHED: true,
  MATCH_NOT_FOUND: true,
  NOT_AUTHORIZED_VERIFIER: true,
};

function isOnlineErrorCode(v: string): v is OnlineTournamentErrorCode {
  return v in ONLINE_ERROR_CODES;
}

/** Friendly wording for an online tournament RPC failure (SupabaseError, Error or string). */
export function describeOnlineTournamentError(err: unknown): string {
  const raw = typeof err === 'string'
    ? err
    : err !== null && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
      ? err.message
      : String(err);
  return isOnlineErrorCode(raw) ? i18n.t(`tournamentErrors.online.${raw}`) : readableError(err);
}

/** The raw error code of an online tournament RPC failure, if it is one. */
export function onlineErrorCode(err: unknown): OnlineTournamentErrorCode | null {
  const raw = err !== null && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : null;
  return raw !== null && isOnlineErrorCode(raw) ? raw : null;
}
