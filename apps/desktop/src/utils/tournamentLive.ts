// tournamentLive.ts — pure state transitions for the live tournament dashboard.
// The store feeds `tournament-progress` events (a few hundred per tournament,
// never per move) through these functions; standings are always derived from
// ended matches, so they cannot drift from the match list.

import type {
  TournamentMatchResult,
  TournamentProgressEvent,
  TournamentSummary,
} from '@ultimate-tricki/types';

export interface LiveMatch {
  matchId: string;
  modelXId: string;
  modelOId: string;
  /** 0-based index of this game within its series. */
  gameIndex: number;
  status: 'running' | 'ended';
  /** null while running. */
  result: TournamentMatchResult | null;
}

export interface LiveTournament {
  tournamentId: string | null;
  total: number;
  completed: number;
  /** In the order the matches started (schedule order once the summary arrives). */
  matches: LiveMatch[];
  /** The one running match the fast-forward viewer shows; null when none is running. */
  followedMatchId: string | null;
}

export interface TournamentParticipantInfo {
  id: string;
  name: string;
}

export interface StandingRow {
  modelId: string;
  name: string;
  wins: number;
  losses: number;
  draws: number;
}

export const EMPTY_LIVE_TOURNAMENT: LiveTournament = {
  tournamentId: null,
  total: 0,
  completed: 0,
  matches: [],
  followedMatchId: null,
};

/** Most wins first, then more draws, then fewer losses; ties keep the order the models were given. */
export function computeStandings(
  models: readonly TournamentParticipantInfo[],
  matches: readonly LiveMatch[],
): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    models.map((m) => [m.id, { modelId: m.id, name: m.name, wins: 0, losses: 0, draws: 0 }]),
  );
  for (const match of matches) {
    if (match.status !== 'ended' || match.result === null) continue;
    const x = rows.get(match.modelXId);
    const o = rows.get(match.modelOId);
    if (x === undefined || o === undefined) continue;
    if (match.result === 'x_wins') {
      x.wins += 1;
      o.losses += 1;
    } else if (match.result === 'o_wins') {
      o.wins += 1;
      x.losses += 1;
    } else {
      x.draws += 1;
      o.draws += 1;
    }
  }
  return [...rows.values()].sort((a, b) => b.wins - a.wins || b.draws - a.draws || a.losses - b.losses);
}

/** After `endedId` finishes, follow the most recently started match that is still running. */
function nextFollowed(matches: readonly LiveMatch[]): string | null {
  for (let i = matches.length - 1; i >= 0; i--) {
    if (matches[i].status === 'running') return matches[i].matchId;
  }
  return null;
}

/**
 * Applies one `tournament-progress` event. Events of another tournament are
 * ignored. The followed match is sticky: it only changes when it ends (or the
 * user picks another), so four interleaved matches do not make the viewer flicker.
 */
export function applyProgressEvent(live: LiveTournament, ev: TournamentProgressEvent): LiveTournament {
  if (live.tournamentId !== null && ev.tournamentId !== live.tournamentId) return live;

  const base: LiveTournament = {
    ...live,
    tournamentId: ev.tournamentId,
    total: ev.total,
    completed: Math.max(live.completed, ev.completed),
  };
  const existing = base.matches.findIndex((m) => m.matchId === ev.matchId);

  if (ev.status === 'started') {
    if (existing !== -1) return base;
    const match: LiveMatch = {
      matchId: ev.matchId,
      modelXId: ev.modelXId,
      modelOId: ev.modelOId,
      gameIndex: ev.gameIndex,
      status: 'running',
      result: null,
    };
    return { ...base, matches: [...base.matches, match], followedMatchId: base.followedMatchId ?? ev.matchId };
  }

  const ended: LiveMatch = {
    matchId: ev.matchId,
    modelXId: ev.modelXId,
    modelOId: ev.modelOId,
    gameIndex: ev.gameIndex,
    status: 'ended',
    result: ev.result,
  };
  const matches =
    existing === -1 ? [...base.matches, ended] : base.matches.map((m, i) => (i === existing ? ended : m));
  const followedMatchId = base.followedMatchId === ev.matchId ? nextFollowed(matches) : base.followedMatchId;
  return { ...base, matches, followedMatchId };
}

/** The summary returned by the command is authoritative: it replaces whatever the events showed. */
export function applySummary(live: LiveTournament, summary: TournamentSummary): LiveTournament {
  return {
    ...live,
    tournamentId: summary.tournamentId,
    total: summary.totalMatches,
    completed: summary.matches.length,
    matches: summary.matches.map((m) => ({
      matchId: m.matchId,
      modelXId: m.modelXId,
      modelOId: m.modelOId,
      gameIndex: m.gameIndex,
      status: 'ended',
      result: m.result,
    })),
    followedMatchId: null,
  };
}
