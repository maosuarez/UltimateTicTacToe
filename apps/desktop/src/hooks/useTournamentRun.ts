// useTournamentRun.ts — read access to the running/finished tournament for the
// dashboard components. Every field is its own selector so a progress event
// re-renders only what changed; per-move data is never here (see
// tournamentFrameBuffer).

import { useMemo } from 'react';
import type { TournamentSummary } from '@ultimate-tricki/types';
import { useTournamentStore } from '@/stores/tournamentStore';
import type { TournamentRunStatus } from '@/stores/tournamentStore';
import { buildModelLabels } from '@/utils/tournamentLabels';
import type { LiveMatch, StandingRow } from '@/utils/tournamentLive';

export function useTournamentRun(): {
  status: TournamentRunStatus;
  completed: number;
  total: number;
  matches: LiveMatch[];
  standings: StandingRow[];
  summary: TournamentSummary | null;
  followedMatchId: string | null;
  /** A cancellation is on its way. */
  cancelling: boolean;
  /** modelId -> display name (disambiguated when two models share a name). */
  labels: Record<string, string>;
  followMatch: (matchId: string) => void;
  cancel: () => Promise<void>;
  reset: () => void;
} {
  const status = useTournamentStore((s) => s.status);
  const completed = useTournamentStore((s) => s.completed);
  const total = useTournamentStore((s) => s.total);
  const matches = useTournamentStore((s) => s.matches);
  const standings = useTournamentStore((s) => s.standings);
  const summary = useTournamentStore((s) => s.summary);
  const followedMatchId = useTournamentStore((s) => s.followedMatchId);
  const participants = useTournamentStore((s) => s.participants);
  const followMatch = useTournamentStore((s) => s.followMatch);
  const cancelling = useTournamentStore((s) => s.cancelling);
  const cancel = useTournamentStore((s) => s.cancel);
  const reset = useTournamentStore((s) => s.reset);
  const labels = useMemo(() => buildModelLabels(participants), [participants]);

  return {
    status, completed, total, matches, standings, summary, followedMatchId, cancelling, labels, followMatch, cancel, reset,
  };
}
