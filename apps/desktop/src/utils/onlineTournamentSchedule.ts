// onlineTournamentSchedule.ts — pure scheduling for online tournaments: a
// round-robin of series (openspec/changes/tournament-series-and-host-console,
// design.md Decisions 1 and 3). Every node derives the SAME schedule from the
// roster (entry order), so no coordinator is needed: every unordered pair of
// entries plays `gamesPerPairing` games, the entry registered first is X at
// even game indices, and X's owner is the authoritative evaluator of each
// game. The server validates the same alternation in report_tournament_match.
//
// Host takeover is manual: once an owner has been inactive for the
// tournament's absence timeout — measured from the start or the owner's latest
// report AS REPORTER, whichever is later — the host may adopt that owner and
// play all of their pending games, including games where the host plays. The
// server enforces the same rule; the client value only shows or hides the
// console button.

import type {
  GameVerificationStatus,
  OnlineMatchWinner,
  OnlineTournament,
  OnlineTournamentMatch,
  OnlineTournamentPairing,
  OnlineTournamentParticipant,
} from '@ultimate-tricki/types';
import { countsInStandings } from '@/utils/onlineVerification';

/** Identifies one game of a series: `x:o:gameIndex`. Used by the bus, the live map and the reported set. */
export function gameKey(p: OnlineTournamentPairing): string {
  return `${p.playerXId}:${p.playerOId}:${p.gameIndex}`;
}

/**
 * Every game of the round-robin of series, N * n * (n - 1) / 2, in roster
 * order: each unordered pair (a entered before b) plays games 0..N-1 with a as
 * X at even indices.
 */
export function buildSeriesSchedule(
  participants: readonly Pick<OnlineTournamentParticipant, 'participantId'>[],
  gamesPerPairing: number,
): OnlineTournamentPairing[] {
  const out: OnlineTournamentPairing[] = [];
  for (let i = 0; i < participants.length; i++) {
    for (let j = i + 1; j < participants.length; j++) {
      const a = participants[i].participantId;
      const b = participants[j].participantId;
      for (let gameIndex = 0; gameIndex < gamesPerPairing; gameIndex++) {
        const [x, o] = gameIndex % 2 === 0 ? [a, b] : [b, a];
        out.push({ playerXId: x, playerOId: o, gameIndex });
      }
    }
  }
  return out;
}

/** Total games of a tournament: N * n * (n - 1) / 2. */
export function seriesTotalGames(entries: number, gamesPerPairing: number): number {
  return (gamesPerPairing * entries * (entries - 1)) / 2;
}

type ReportedGame = Pick<OnlineTournamentMatch, 'playerXId' | 'playerOId' | 'gameIndex' | 'reportedBy' | 'createdAt'>;
type TournamentClock = Pick<OnlineTournament, 'startedAt' | 'absenceTimeoutMinutes'>;

/**
 * Last sign of life of a user (epoch ms): the tournament start or their latest
 * report as reporter, whichever is later. Null before the start.
 */
export function participantActivity(tournament: TournamentClock, reported: readonly ReportedGame[], userId: string): number | null {
  if (tournament.startedAt === null) return null;
  let last = Date.parse(tournament.startedAt);
  for (const m of reported) {
    if (m.reportedBy !== userId) continue;
    const t = Date.parse(m.createdAt);
    if (t > last) last = t;
  }
  return last;
}

/** Epoch ms at which the user becomes absent; null before the start. */
export function absentSince(tournament: TournamentClock, reported: readonly ReportedGame[], userId: string): number | null {
  const last = participantActivity(tournament, reported, userId);
  return last === null ? null : last + tournament.absenceTimeoutMinutes * 60_000;
}

/** True once `absenceTimeoutMinutes` have passed since the user's latest activity. */
export function isAbsent(tournament: TournamentClock, reported: readonly ReportedGame[], userId: string, now: number): boolean {
  const since = absentSince(tournament, reported, userId);
  return since !== null && now >= since;
}

export interface NodeAssignmentInput {
  tournament: Pick<OnlineTournament, 'status' | 'gamesPerPairing'>;
  participants: readonly OnlineTournamentParticipant[];
  /** Games already recorded by the server. */
  reported: readonly OnlineTournamentPairing[];
  /** Keys (gameKey) of games another node is visibly playing. */
  runningElsewhere: ReadonlySet<string>;
  myUserId: string;
  /** Users whose pending games the host decided to run on this node. */
  adopted: ReadonlySet<string>;
}

/**
 * The games this node should evaluate now: its own (it owns X), then those of
 * adopted users. Recorded games and games running elsewhere are skipped.
 */
export function gamesForNode(input: NodeAssignmentInput): OnlineTournamentPairing[] {
  const { tournament, participants, myUserId, adopted } = input;
  if (tournament.status !== 'in_progress') return [];

  const done = new Set(input.reported.map(gameKey));
  const owner = new Map(participants.map((p) => [p.participantId, p.userId]));
  const free = buildSeriesSchedule(participants, tournament.gamesPerPairing).filter(
    (g) => !done.has(gameKey(g)) && !input.runningElsewhere.has(gameKey(g)),
  );
  const mine = free.filter((g) => owner.get(g.playerXId) === myUserId);
  const theirs = free.filter((g) => {
    const x = owner.get(g.playerXId);
    return x !== undefined && x !== myUserId && adopted.has(x);
  });
  return [...mine, ...theirs];
}

export type SeriesGameStatus = 'pending' | 'running' | 'done';

export interface ParticipantGame extends OnlineTournamentPairing {
  key: string;
  status: SeriesGameStatus;
  /** Account that reported the game; null until done. */
  reportedBy: string | null;
  winner: OnlineMatchWinner | null;
  /** Null until reported. */
  verification: GameVerificationStatus | null;
}

export interface ParticipantProgress {
  participantId: string;
  userId: string;
  modelName: string;
  authorName: string;
  /** The games assigned to this participant's device (their entry is X), in schedule order. */
  games: ParticipantGame[];
  pending: number;
  running: number;
  done: number;
  /** Epoch ms of the latest activity (see participantActivity); null before the start. */
  lastActivityAt: number | null;
  /** Epoch ms at which the participant counts as absent; null before the start. */
  absentAt: number | null;
  absent: boolean;
}

/** Per-participant progress for the host console. */
export function participantProgress(input: {
  tournament: Pick<OnlineTournament, 'startedAt' | 'absenceTimeoutMinutes' | 'gamesPerPairing'>;
  participants: readonly OnlineTournamentParticipant[];
  reported: readonly Pick<OnlineTournamentMatch, 'playerXId' | 'playerOId' | 'gameIndex' | 'reportedBy' | 'createdAt' | 'winner' | 'verificationStatus'>[];
  runningElsewhere: ReadonlySet<string>;
  now: number;
}): ParticipantProgress[] {
  const { tournament, participants, reported, runningElsewhere, now } = input;
  const byKey = new Map(reported.map((m) => [gameKey(m), m]));
  const schedule = buildSeriesSchedule(participants, tournament.gamesPerPairing);

  return participants.map((p) => {
    const games = schedule
      .filter((g) => g.playerXId === p.participantId)
      .map((g): ParticipantGame => {
        const key = gameKey(g);
        const m = byKey.get(key);
        if (m !== undefined) return { ...g, key, status: 'done', reportedBy: m.reportedBy, winner: m.winner, verification: m.verificationStatus };
        return { ...g, key, status: runningElsewhere.has(key) ? 'running' : 'pending', reportedBy: null, winner: null, verification: null };
      });
    const count = (s: SeriesGameStatus): number => games.filter((g) => g.status === s).length;
    return {
      participantId: p.participantId,
      userId: p.userId,
      modelName: p.modelName,
      authorName: p.signedBy.display_name,
      games,
      pending: count('pending'),
      running: count('running'),
      done: count('done'),
      lastActivityAt: participantActivity(tournament, reported, p.userId),
      absentAt: absentSince(tournament, reported, p.userId),
      absent: isAbsent(tournament, reported, p.userId, now),
    };
  });
}

export interface OnlineStandingRow {
  participantId: string;
  modelName: string;
  authorName: string;
  wins: number;
  losses: number;
  draws: number;
  played: number;
  /** Of `played`, the games another device confirmed. */
  verified: number;
}

/**
 * Standings summed over every recorded game that counts (never from a node's
 * claim): not the disputed ones, and unverified ones only after the timeout,
 * sorted like the server picks the champion: wins, then draws, then fewer
 * losses, then entry order.
 */
export function computeOnlineStandings(
  participants: readonly OnlineTournamentParticipant[],
  matches: readonly Pick<OnlineTournamentMatch, 'playerXId' | 'playerOId' | 'gameIndex' | 'winner' | 'verificationStatus' | 'createdAt'>[],
  tournament: Pick<OnlineTournament, 'absenceTimeoutMinutes'>,
  now: number,
): OnlineStandingRow[] {
  const rows = new Map<string, OnlineStandingRow>(
    participants.map((p) => [
      p.participantId,
      { participantId: p.participantId, modelName: p.modelName, authorName: p.signedBy.display_name, wins: 0, losses: 0, draws: 0, played: 0, verified: 0 },
    ]),
  );
  const seen = new Set<string>();
  for (const m of matches) {
    const key = gameKey(m);
    const x = rows.get(m.playerXId);
    const o = rows.get(m.playerOId);
    if (seen.has(key) || x === undefined || o === undefined) continue;
    seen.add(key);
    if (!countsInStandings(m, tournament, now)) continue;
    tally(x, o, m.winner);
    if (m.verificationStatus === 'verified') {
      x.verified += 1;
      o.verified += 1;
    }
  }
  return [...rows.values()].sort((a, b) => b.wins - a.wins || b.draws - a.draws || a.losses - b.losses);
}

function tally(x: OnlineStandingRow, o: OnlineStandingRow, winner: OnlineMatchWinner): void {
  x.played += 1;
  o.played += 1;
  if (winner === 'X') {
    x.wins += 1;
    o.losses += 1;
  } else if (winner === 'O') {
    o.wins += 1;
    x.losses += 1;
  } else {
    x.draws += 1;
    o.draws += 1;
  }
}
