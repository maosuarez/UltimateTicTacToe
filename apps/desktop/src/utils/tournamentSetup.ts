// tournamentSetup.ts — pure helpers for choosing tournament participants and
// wording tournament errors.

import { readableError } from './readableError';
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
  if (count < minModels) return `Select at least ${minModels} models (${count} selected).`;
  if (count > maxModels) return `Select at most ${maxModels} models (${count} selected).`;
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
  return n === null || n < min || n > max ? `Games per pairing must be a whole number from ${min} to ${max}.` : null;
}

/** null when `raw` is a legal absence timeout in minutes, otherwise what the user should do. */
export function validateAbsenceTimeout(raw: string): string | null {
  const n = parseWholeNumber(raw);
  const { min, max } = ONLINE_TOURNAMENT_LIMITS.absenceTimeoutMinutes;
  return n === null || n < min || n > max ? `The absence timeout must be a whole number of minutes from ${min} to ${max}.` : null;
}

/** Friendly wording for whatever `run_local_tournament` (or the transport) rejected with. */
export function describeTournamentError(err: unknown): string {
  const raw = typeof err === 'string' ? err : err instanceof Error ? err.message : String(err);
  const invalid = /^model (.+) is invalid: (.+)$/.exec(raw);
  if (invalid !== null) {
    return `One of the selected models cannot be run (${invalid[2]}). Open it in the AI Builder, fix it and save it again.`;
  }
  if (raw.includes('between')) return `${raw}.`;
  return `The tournament could not be completed: ${raw}`;
}

const ONLINE_ERROR_TEXT: Record<OnlineTournamentErrorCode, string> = {
  NOT_AUTHENTICATED: 'Sign in to take part in online tournaments.',
  INVALID_TOURNAMENT: 'Check the tournament name, the participant limit, the games per pairing and the absence timeout.',
  TOURNAMENT_NOT_FOUND: 'This tournament no longer exists or is private.',
  TOURNAMENT_NOT_OPEN: 'Registration for this tournament is closed.',
  TOURNAMENT_FULL: 'This tournament is full.',
  DUPLICATE_PARTICIPANT: 'You already entered an agent in this tournament (one agent per person).',
  UNREGISTERED_MODEL: 'This model is not registered online. Register it first.',
  MODEL_NOT_OWNED: 'You can only enter models registered by your own account.',
  MODEL_RETIRED: 'This model was retired and can no longer play. Enter another one.',
  NOT_HOST: 'Only the host can start this tournament.',
  NOT_ENOUGH_PARTICIPANTS: 'At least 2 agents are needed to start.',
  TOURNAMENT_NOT_IN_PROGRESS: 'The tournament is not running.',
  INVALID_PAIRING: 'That game is not part of this tournament.',
  SIGNATURE_MISMATCH: 'A model does not match its signed tournament entry.',
  NOT_AUTHORIZED_REPORTER: 'This device is not allowed to report that game.',
  INVALID_REPORT: 'The server rejected the match report.',
  MATCH_ALREADY_REPORTED: 'That match was already reported with a different result.',
  TOURNAMENT_FINISHED: 'This tournament has already ended.',
  MATCH_NOT_FOUND: 'That game is no longer recorded.',
  NOT_AUTHORIZED_VERIFIER: 'This account is not allowed to verify that game.',
};

function isOnlineErrorCode(v: string): v is OnlineTournamentErrorCode {
  return v in ONLINE_ERROR_TEXT;
}

/** Friendly wording for an online tournament RPC failure (SupabaseError, Error or string). */
export function describeOnlineTournamentError(err: unknown): string {
  const raw = typeof err === 'string'
    ? err
    : err !== null && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
      ? err.message
      : String(err);
  return isOnlineErrorCode(raw) ? ONLINE_ERROR_TEXT[raw] : readableError(err);
}

/** The raw error code of an online tournament RPC failure, if it is one. */
export function onlineErrorCode(err: unknown): OnlineTournamentErrorCode | null {
  const raw = err !== null && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : null;
  return raw !== null && isOnlineErrorCode(raw) ? raw : null;
}
