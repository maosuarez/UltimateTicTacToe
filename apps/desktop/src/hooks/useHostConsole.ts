// useHostConsole.ts — per-participant progress of the open online tournament
// for the host console (openspec/changes/tournament-series-and-host-console,
// design.md Decision 3): assigned games with their state and executor, last
// activity, absence, and the host-only manual takeover. The clock ticks while
// the tournament runs so the takeover action appears once the timeout passes.

import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { OnlineTournamentMatch } from '@ultimate-tricki/types';
import { useNow } from '@/hooks/useNow';
import { useOnlineTournamentStore, runningGameKeys } from '@/stores/tournamentStore';
import { participantProgress } from '@/utils/onlineTournamentSchedule';
import type { ParticipantProgress } from '@/utils/onlineTournamentSchedule';
import { canSettleDispute } from '@/utils/onlineVerification';

/** How often absence is re-evaluated on screen. */
const CONSOLE_TICK_MS = 5_000;

export interface HostConsoleView {
  rows: ParticipantProgress[];
  isHost: boolean;
  myUserId: string | null;
  /** Users whose pending games this node runs. */
  adopted: readonly string[];
  now: number;
  /** Model name of an entry. */
  entryName: (participantId: string) => string;
  /** Display name of a reporting account (entrant or host). */
  accountName: (userId: string) => string;
  takeOver: (userId: string) => void;
  /** Games whose replay differs from the report; `canResolve` when the viewer is a host who can replay them. */
  disputes: { match: OnlineTournamentMatch; canResolve: boolean }[];
  /** Match ids this node is replaying or about to. */
  resolving: readonly string[];
  resolveDispute: (matchId: string) => void;
}

export function useHostConsole(): HostConsoleView {
  const { t } = useTranslation();
  const tournament = useOnlineTournamentStore((s) => s.tournament);
  const participants = useOnlineTournamentStore((s) => s.participants);
  const matches = useOnlineTournamentStore((s) => s.matches);
  const live = useOnlineTournamentStore((s) => s.live);
  const myUserId = useOnlineTournamentStore((s) => s.myUserId);
  const adopted = useOnlineTournamentStore((s) => s.adopted);
  const takeOver = useOnlineTournamentStore((s) => s.takeOver);
  const resolving = useOnlineTournamentStore((s) => s.resolving);
  const resolveDispute = useOnlineTournamentStore((s) => s.resolveDispute);
  const now = useNow(tournament?.status === 'in_progress', CONSOLE_TICK_MS);

  const disputes = useMemo(
    () =>
      matches
        .filter((m) => m.verificationStatus === 'disputed')
        .map((match) => ({
          match,
          canResolve:
            tournament !== null && myUserId !== null && tournament.hostId === myUserId &&
            canSettleDispute(match, { tournament, participants, matches, myUserId }),
        })),
    [matches, tournament, participants, myUserId],
  );

  const rows = useMemo(
    () =>
      tournament === null || tournament.startedAt === null
        ? []
        : participantProgress({ tournament, participants, reported: matches, runningElsewhere: runningGameKeys(live, now), now }),
    [tournament, participants, matches, live, now],
  );

  const entryName = useCallback(
    (participantId: string) => participants.find((p) => p.participantId === participantId)?.modelName ?? t('tournament.explorer.unknown'),
    [participants, t],
  );
  const accountName = useCallback(
    (userId: string) => {
      const entrant = participants.find((p) => p.userId === userId);
      if (entrant !== undefined) return entrant.signedBy.display_name;
      return tournament?.hostId === userId ? t('tournament.console.hostName') : t('tournament.explorer.unknown');
    },
    [participants, tournament, t],
  );

  return {
    rows,
    isHost: tournament !== null && myUserId !== null && tournament.hostId === myUserId,
    myUserId,
    adopted,
    now,
    entryName,
    accountName,
    takeOver,
    disputes,
    resolving,
    resolveDispute,
  };
}
