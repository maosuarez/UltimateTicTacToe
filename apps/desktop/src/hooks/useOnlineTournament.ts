// useOnlineTournament.ts — read access to the currently open online
// tournament for the dashboard: roster, standings (summed over reported games
// only, never a node's claim) and the actions the dashboard exposes.

import { useMemo } from 'react';
import type { OnlineTournament, OnlineTournamentMatch, OnlineTournamentParticipant } from '@ultimate-tricki/types';
import { useNow } from '@/hooks/useNow';
import { useOnlineTournamentStore } from '@/stores/tournamentStore';
import type { OnlineRunnerStatus } from '@/stores/tournamentStore';
import { computeOnlineStandings, seriesTotalGames } from '@/utils/onlineTournamentSchedule';
import type { OnlineStandingRow } from '@/utils/onlineTournamentSchedule';

/** How often an unverified game is checked against its timeout on screen. */
const STANDINGS_TICK_MS = 5_000;

export function useOnlineTournament(): {
  tournament: OnlineTournament | null;
  participants: OnlineTournamentParticipant[];
  matches: OnlineTournamentMatch[];
  standings: OnlineStandingRow[];
  runnerStatus: OnlineRunnerStatus;
  runnerError: string | null;
  actionError: string | null;
  busy: boolean;
  myUserId: string | null;
  isHost: boolean;
  myParticipant: OnlineTournamentParticipant | null;
  /** Games of the whole round-robin of series: N * n * (n - 1) / 2. */
  totalGames: number;
  startTournament: () => Promise<void>;
  cancelTournament: () => Promise<void>;
  close: () => void;
  clearActionError: () => void;
} {
  const tournament = useOnlineTournamentStore((s) => s.tournament);
  const participants = useOnlineTournamentStore((s) => s.participants);
  const matches = useOnlineTournamentStore((s) => s.matches);
  const runnerStatus = useOnlineTournamentStore((s) => s.runnerStatus);
  const runnerError = useOnlineTournamentStore((s) => s.runnerError);
  const actionError = useOnlineTournamentStore((s) => s.actionError);
  const busy = useOnlineTournamentStore((s) => s.busy);
  const myUserId = useOnlineTournamentStore((s) => s.myUserId);
  const startTournament = useOnlineTournamentStore((s) => s.startTournament);
  const cancelTournament = useOnlineTournamentStore((s) => s.cancelTournament);
  const close = useOnlineTournamentStore((s) => s.close);
  const clearActionError = useOnlineTournamentStore((s) => s.clearActionError);

  const now = useNow(tournament?.status === 'in_progress', STANDINGS_TICK_MS);
  const standings = useMemo(
    () => (tournament === null ? [] : computeOnlineStandings(participants, matches, tournament, now)),
    [tournament, participants, matches, now],
  );
  const isHost = tournament !== null && myUserId !== null && tournament.hostId === myUserId;
  const myParticipant = participants.find((p) => p.userId === myUserId) ?? null;

  return {
    tournament,
    participants,
    matches,
    standings,
    runnerStatus,
    runnerError,
    actionError,
    busy,
    myUserId,
    isHost,
    myParticipant,
    totalGames: tournament === null ? 0 : seriesTotalGames(participants.length, tournament.gamesPerPairing),
    startTournament,
    cancelTournament,
    close,
    clearActionError,
  };
}
