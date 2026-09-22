// useUploadTournamentResults.ts — uploads a finished local tournament's
// standings to Supabase. Only models the local library knows to be registered
// online can be uploaded (the server verifies authorship again). The flow is a
// plain async function (never throws, always resolves to an outcome) so it can
// be tested without rendering; the hook only keeps the status for the UI.
// State is per-mount: nothing here needs to survive navigation.

import { useCallback, useState } from 'react';
import type { TournamentSummary } from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';
import { useLocalModels } from '@/hooks/useLocalModels';
import { buildResultsUpload, describeBuildError, describeSubmitError } from '@/utils/tournamentResultsUpload';

export type UploadOutcome = { ok: true } | { ok: false; error: string };

export async function uploadTournamentSummary(
  summary: TournamentSummary,
  registeredHashes: ReadonlySet<string>,
): Promise<UploadOutcome> {
  const built = buildResultsUpload(summary, registeredHashes);
  if (!built.ok) return { ok: false, error: describeBuildError(built.error) };

  try {
    await supabaseService.tournaments.submitResults(built.payload);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: describeSubmitError(err) };
  }
}

export function useUploadTournamentResults(): {
  status: 'idle' | 'uploading' | 'done' | 'error';
  error: string | null;
  upload: (summary: TournamentSummary) => Promise<void>;
  reset: () => void;
} {
  const { models } = useLocalModels();
  const [status, setStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(
    async (summary: TournamentSummary) => {
      // Ignore a second click while an upload is in flight.
      if (status === 'uploading') return;
      setStatus('uploading');
      setError(null);
      const registered = new Set(models.filter((m) => m.registeredRemotely).map((m) => m.id));
      const outcome = await uploadTournamentSummary(summary, registered);
      setStatus(outcome.ok ? 'done' : 'error');
      setError(outcome.ok ? null : outcome.error);
    },
    [models, status],
  );

  const reset = useCallback(() => {
    setStatus('idle');
    setError(null);
  }, []);

  return { status, error, upload, reset };
}
