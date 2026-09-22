// useTournamentSetup.ts — model selection for a new tournament: which local
// models are ticked, whether the count is legal, and the actions the setup
// screen needs. Selection is per-mount; the run itself lives in tournamentStore.

import { useCallback, useMemo, useState } from 'react';
import type { LocalModel } from '@/types/localModel.types';
import { isTauri } from '@/services/transport/localTransport';
import { useLocalModels } from '@/hooks/useLocalModels';
import { useTournamentStore } from '@/stores/tournamentStore';
import { uploadEligibility, validateModelCount } from '@/utils/tournamentSetup';

export interface TournamentSetupModel {
  models: LocalModel[];
  selected: ReadonlySet<string>;
  /** Selected models whose results cannot be uploaded (unsigned or not registered online). */
  notUploadable: LocalModel[];
  /** Why Start is disabled; null when a tournament can start. */
  blockedReason: string | null;
  error: string | null;
  registeringId: string | null;
  /** Why the last "Register online" attempt failed; null when it succeeded or none was made. */
  registerError: string | null;
  toggle: (id: string) => void;
  start: () => void;
  register: (id: string) => Promise<void>;
}

/**
 * Call it in the page, not in the setup screen: the setup screen is unmounted
 * while a tournament runs, and the selection must survive a failed start.
 */
export function useTournamentSetup(): TournamentSetupModel {
  const { models, retryRegistration } = useLocalModels();
  const error = useTournamentStore((s) => s.error);
  const startTournament = useTournamentStore((s) => s.start);
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set());
  const [registeringId, setRegisteringId] = useState<string | null>(null);
  const [registerError, setRegisterError] = useState<string | null>(null);

  // Ignore ids of models deleted from the library since they were ticked.
  const selectedModels = useMemo(() => models.filter((m) => selection.has(m.id)), [models, selection]);
  const selected = useMemo(() => new Set(selectedModels.map((m) => m.id)), [selectedModels]);
  const notUploadable = useMemo(
    () => selectedModels.filter((m) => uploadEligibility(m) !== 'registered'),
    [selectedModels],
  );

  const blockedReason = !isTauri()
    ? 'Tournaments run on the desktop application.'
    : validateModelCount(selectedModels.length);

  const toggle = useCallback((id: string) => {
    setSelection((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);

  const start = useCallback(() => {
    if (blockedReason === null) void startTournament(selectedModels);
  }, [blockedReason, selectedModels, startTournament]);

  const register = useCallback(
    async (id: string) => {
      setRegisteringId(id);
      setRegisterError(null);
      try {
        const outcome = await retryRegistration(id);
        if (outcome.status === 'local_only') setRegisterError(`Could not register ${outcome.model.name}: ${outcome.reason}`);
      } catch (err) {
        setRegisterError(err instanceof Error ? err.message : String(err));
      } finally {
        setRegisteringId(null);
      }
    },
    [retryRegistration],
  );

  return { models, selected, notUploadable, blockedReason, error, registeringId, registerError, toggle, start, register };
}
