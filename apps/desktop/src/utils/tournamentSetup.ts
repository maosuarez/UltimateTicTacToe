// tournamentSetup.ts — pure helpers for choosing tournament participants and
// wording tournament errors.

import { TOURNAMENT_LIMITS } from '@ultimate-tricki/types';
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
