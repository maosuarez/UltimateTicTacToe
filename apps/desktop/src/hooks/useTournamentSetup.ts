// useTournamentSetup.ts — model selection for a new tournament: which local
// models are ticked, the series length, whether both are legal, and the
// actions the setup screen needs. Selection is per-mount; the run itself lives
// in tournamentStore.

import i18n from '@/services/i18n';
import { readableError } from '@/utils/readableError';
import { useCallback, useMemo, useState } from 'react';
import { SERIES_LIMITS } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';
import { isTauri } from '@/services/transport/localTransport';
import { useLocalModels } from '@/hooks/useLocalModels';
import { useTournamentStore } from '@/stores/tournamentStore';
import { retirementOf } from '@/utils/irMigration';
import { seriesTotalGames } from '@/utils/onlineTournamentSchedule';
import { parseWholeNumber, uploadEligibility, validateGamesPerPairing, validateModelCount } from '@/utils/tournamentSetup';

export interface TournamentSetupModel {
  models: LocalModel[];
  selected: ReadonlySet<string>;
  /** Selected models whose results cannot be uploaded (unsigned or not registered online). */
  notUploadable: LocalModel[];
  /** Games per pairing as typed. */
  gamesPerPairing: string;
  /** Why the series length cannot be used; null when valid. */
  seriesError: string | null;
  /** Games the current selection and series length would play; null when either is invalid. */
  totalGames: number | null;
  /** Why Start is disabled; null when a tournament can start. */
  blockedReason: string | null;
  error: string | null;
  registeringId: string | null;
  /** Why the last "Register online" attempt failed; null when it succeeded or none was made. */
  registerError: string | null;
  toggle: (id: string) => void;
  setGamesPerPairing: (value: string) => void;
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
  const [gamesPerPairing, setGamesPerPairing] = useState<string>(String(SERIES_LIMITS.default));
  const [registeringId, setRegisteringId] = useState<string | null>(null);
  const [registerError, setRegisterError] = useState<string | null>(null);

  // Ignore ids of models deleted from the library since they were ticked; retired models cannot play.
  const selectedModels = useMemo(
    () => models.filter((m) => selection.has(m.id) && retirementOf(m.irJson) === null),
    [models, selection],
  );
  const selected = useMemo(() => new Set(selectedModels.map((m) => m.id)), [selectedModels]);
  const notUploadable = useMemo(
    () => selectedModels.filter((m) => uploadEligibility(m) !== 'registered'),
    [selectedModels],
  );

  const seriesError = validateGamesPerPairing(gamesPerPairing);
  const series = seriesError === null ? parseWholeNumber(gamesPerPairing) : null;
  const countError = validateModelCount(selectedModels.length);
  const totalGames = series !== null && countError === null ? seriesTotalGames(selectedModels.length, series) : null;
  const blockedReason = !isTauri() ? i18n.t('tournamentErrors.desktopOnly') : (countError ?? seriesError);

  const toggle = useCallback((id: string) => {
    setSelection((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);

  const start = useCallback(() => {
    if (blockedReason === null && series !== null) void startTournament(selectedModels, series);
  }, [blockedReason, selectedModels, series, startTournament]);

  const register = useCallback(
    async (id: string) => {
      setRegisteringId(id);
      setRegisterError(null);
      try {
        const outcome = await retryRegistration(id);
        if (outcome.status === 'local_only') setRegisterError(`Could not register ${outcome.model.name}: ${outcome.reason}`);
      } catch (err) {
        setRegisterError(readableError(err));
      } finally {
        setRegisteringId(null);
      }
    },
    [retryRegistration],
  );

  return {
    models, selected, notUploadable, gamesPerPairing, seriesError, totalGames, blockedReason, error,
    registeringId, registerError, toggle, setGamesPerPairing, start, register,
  };
}
