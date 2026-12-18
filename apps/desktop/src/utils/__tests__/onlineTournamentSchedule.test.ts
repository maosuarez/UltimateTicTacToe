import { describe, expect, it } from 'vitest';
import type { OnlineTournament, OnlineTournamentMatch, OnlineTournamentParticipant } from '@ultimate-tricki/types';
import {
  buildSeriesSchedule,
  computeOnlineStandings,
  gameKey,
  gamesForNode,
  isAbsent,
  participantActivity,
  participantProgress,
  seriesTotalGames,
} from '@/utils/onlineTournamentSchedule';

const entry = (id: string, userId: string): OnlineTournamentParticipant => ({
  participantId: id, tournamentId: 't', userId, modelHash: id.repeat(64).slice(0, 64), modelName: id.toUpperCase(),
  signedBy: { user_id: userId, display_name: `${userId}-name` }, wins: 0, losses: 0, draws: 0, registeredAt: '',
});
const roster = [entry('a', 'host'), entry('b', 'u2'), entry('c', 'u3')];
const START = Date.parse('2026-09-22T10:00:00Z');
const MIN = 60_000;
const tournament: OnlineTournament = {
  id: 't', title: 'Cup', hostId: 'host', maxParticipants: 4, isPublic: true, gamesPerPairing: 10, absenceTimeoutMinutes: 5,
  status: 'in_progress', championParticipantId: null, participantCount: 3, entrantUserIds: [], createdAt: '',
  startedAt: new Date(START).toISOString(), completedAt: null,
};
const at = (ms: number): string => new Date(START + ms).toISOString();
const game = (x: string, o: string, gameIndex: number, reportedBy: string, createdAt: string, winner: OnlineTournamentMatch['winner'] = 'draw') =>
  ({ playerXId: x, playerOId: o, gameIndex, reportedBy, createdAt, winner, verificationStatus: 'verified' as const });
const base = { tournament, participants: roster, reported: [], runningElsewhere: new Set<string>(), adopted: new Set<string>() };

// Parity with the PGlite harness of 20260924000001_tournament_series.sql: the
// same 3-entry, N = 10 tournament, the same alternation and absence cases.
describe('buildSeriesSchedule', () => {
  it('plays N * n * (n - 1) / 2 games, the first entry X at even indices', () => {
    const schedule = buildSeriesSchedule(roster, 10);
    expect(schedule).toHaveLength(30);
    expect(seriesTotalGames(3, 10)).toBe(30);
    expect(schedule.slice(0, 3)).toEqual([
      { playerXId: 'a', playerOId: 'b', gameIndex: 0 },
      { playerXId: 'b', playerOId: 'a', gameIndex: 1 },
      { playerXId: 'a', playerOId: 'b', gameIndex: 2 },
    ]);
    for (const [first, second] of [['a', 'b'], ['a', 'c'], ['b', 'c']]) {
      const series = schedule.filter((g) => [g.playerXId, g.playerOId].sort().join() === [first, second].join());
      expect(series.map((g) => g.gameIndex)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(series.every((g) => (g.playerXId === first) === (g.gameIndex % 2 === 0))).toBe(true);
    }
    for (const p of ['a', 'b', 'c']) expect(schedule.filter((g) => g.playerXId === p)).toHaveLength(10);
    expect(new Set(schedule.map(gameKey)).size).toBe(30);
  });

  it('gives the first entry one extra X in an odd series', () => {
    const schedule = buildSeriesSchedule(roster.slice(0, 2), 11);
    expect(schedule.filter((g) => g.playerXId === 'a')).toHaveLength(6);
    expect(schedule.filter((g) => g.playerXId === 'b')).toHaveLength(5);
  });
});

describe('participantActivity / isAbsent', () => {
  it('counts from the start when the user never reported', () => {
    expect(participantActivity(tournament, [], 'u3')).toBe(START);
    expect(isAbsent(tournament, [], 'u3', START + 5 * MIN - 1)).toBe(false);
    expect(isAbsent(tournament, [], 'u3', START + 5 * MIN)).toBe(true);
  });

  it('counts from the latest report as reporter; the host taking over does not refresh the owner', () => {
    const reported = [game('b', 'a', 1, 'u2', at(4 * MIN)), game('b', 'c', 0, 'host', at(8 * MIN))];
    expect(participantActivity(tournament, reported, 'u2')).toBe(START + 4 * MIN);
    // Owner active 2 minutes ago: not absent (premature takeover).
    expect(isAbsent(tournament, reported, 'u2', START + 6 * MIN)).toBe(false);
    // 6 minutes later: absent, despite the host's own later report of u2's game.
    expect(isAbsent(tournament, reported, 'u2', START + 10 * MIN)).toBe(true);
  });

  it('is never absent before the start', () => {
    const registering = { ...tournament, startedAt: null };
    expect(participantActivity(registering, [], 'u2')).toBeNull();
    expect(isAbsent(registering, [], 'u2', START + 60 * MIN)).toBe(false);
  });
});

describe('gamesForNode', () => {
  it('returns only the games whose X entry this node owns', () => {
    const due = gamesForNode({ ...base, myUserId: 'u2' });
    expect(due).toHaveLength(10);
    expect(due.every((g) => g.playerXId === 'b')).toBe(true);
    expect(gamesForNode({ ...base, myUserId: 'u2', tournament: { ...tournament, status: 'registering' } })).toEqual([]);
    expect(gamesForNode({ ...base, myUserId: 'nobody' })).toEqual([]);
  });

  it('skips recorded games and games running elsewhere', () => {
    const reported = [{ playerXId: 'b', playerOId: 'a', gameIndex: 1 }];
    const runningElsewhere = new Set(['b:c:0']);
    const due = gamesForNode({ ...base, myUserId: 'u2', reported, runningElsewhere }).map(gameKey);
    expect(due).not.toContain('b:a:1');
    expect(due).not.toContain('b:c:0');
    expect(due).toHaveLength(8);
  });

  it('never runs other owners games without an explicit adoption, then runs all of them after its own', () => {
    expect(gamesForNode({ ...base, myUserId: 'host' }).every((g) => g.playerXId === 'a')).toBe(true);
    const due = gamesForNode({ ...base, myUserId: 'host', adopted: new Set(['u2']) });
    expect(due).toHaveLength(20);
    expect(due.slice(0, 10).every((g) => g.playerXId === 'a')).toBe(true);
    expect(due.slice(10).every((g) => g.playerXId === 'b')).toBe(true);
    // Including the games where the host's own entry is O.
    expect(due.some((g) => g.playerXId === 'b' && g.playerOId === 'a')).toBe(true);
  });

  it('a returning owner plays only what is still unrecorded and not running elsewhere', () => {
    const reported = [{ playerXId: 'b', playerOId: 'a', gameIndex: 1 }, { playerXId: 'b', playerOId: 'a', gameIndex: 3 }];
    const runningElsewhere = new Set(['b:a:5']);
    const due = gamesForNode({ ...base, myUserId: 'u2', reported, runningElsewhere }).map(gameKey);
    expect(due).toEqual(['b:a:7', 'b:a:9', 'b:c:0', 'b:c:2', 'b:c:4', 'b:c:6', 'b:c:8']);
  });
});

describe('participantProgress', () => {
  it('shows pending, running and done games with their executor and the absence state', () => {
    const reported = [
      game('b', 'a', 1, 'u2', at(1 * MIN), 'X'),
      game('b', 'a', 3, 'u2', at(2 * MIN), 'O'),
      game('b', 'c', 0, 'host', at(9 * MIN), 'draw'),
    ];
    const rows = participantProgress({
      tournament, participants: roster, reported, runningElsewhere: new Set(['b:a:5']), now: START + 10 * MIN,
    });
    const b = rows.find((r) => r.participantId === 'b');
    expect(b).toMatchObject({ userId: 'u2', modelName: 'B', authorName: 'u2-name', done: 3, running: 1, pending: 6, absent: true });
    expect(b?.lastActivityAt).toBe(START + 2 * MIN);
    expect(b?.absentAt).toBe(START + 7 * MIN);
    expect(b?.games.find((g) => g.key === 'b:c:0')).toMatchObject({ status: 'done', reportedBy: 'host', winner: 'draw', verification: 'verified' });
    expect(b?.games.find((g) => g.key === 'b:a:5')).toMatchObject({ status: 'running', reportedBy: null });
    const a = rows.find((r) => r.participantId === 'a');
    // The host reported (a takeover) at 9 min: that is the host's activity, not u2's.
    expect(a).toMatchObject({ done: 0, pending: 10, absent: false, lastActivityAt: START + 9 * MIN });
  });
});

describe('computeOnlineStandings', () => {
  it('sums every recorded game once and sorts by wins, draws, losses', () => {
    const ok = { verificationStatus: 'verified', createdAt: at(0) } as const;
    const rows = computeOnlineStandings(roster, [
      { playerXId: 'a', playerOId: 'b', gameIndex: 0, winner: 'O', ...ok },
      { playerXId: 'a', playerOId: 'b', gameIndex: 0, winner: 'O', ...ok },
      { playerXId: 'a', playerOId: 'b', gameIndex: 2, winner: 'O', ...ok },
      { playerXId: 'c', playerOId: 'a', gameIndex: 1, winner: 'draw', ...ok },
      { playerXId: 'b', playerOId: 'c', gameIndex: 0, winner: 'X', ...ok },
    ], tournament, START);
    expect(rows.map((r) => [r.participantId, r.wins, r.losses, r.draws, r.played])).toEqual([
      ['b', 3, 0, 0, 3],
      ['c', 0, 1, 1, 2],
      ['a', 0, 2, 1, 3],
    ]);
    expect(rows[0].authorName).toBe('u2-name');
  });

  it('leaves out disputed games, and unverified ones until the timeout ends', () => {
    const g = { playerXId: 'a', playerOId: 'b', winner: 'X' } as const;
    const games = [
      { ...g, gameIndex: 0, verificationStatus: 'verified' as const, createdAt: at(0) },
      { ...g, gameIndex: 2, verificationStatus: 'disputed' as const, createdAt: at(0) },
      { ...g, gameIndex: 4, verificationStatus: 'unverified' as const, createdAt: at(0) },
    ];
    const a = (now: number) => computeOnlineStandings(roster, games, tournament, now).find((r) => r.participantId === 'a');
    expect(a(START)).toMatchObject({ wins: 1, played: 1, verified: 1 });
    expect(a(START + tournament.absenceTimeoutMinutes * MIN)).toMatchObject({ wins: 2, played: 2, verified: 1 });
  });
});
