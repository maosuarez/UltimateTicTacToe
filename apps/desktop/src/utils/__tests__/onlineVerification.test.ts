import { describe, expect, it } from 'vitest';
import { BUDGET_VERSION } from '@ultimate-tricki/types';
import type { OnlineTournamentMatch, OnlineTournamentParticipant } from '@ultimate-tricki/types';
import {
  canSettleDispute, countsInStandings, deriveGameSeed, mayVerifyFrom, tournamentSettlesAt, verificationsForNode,
} from '@/utils/onlineVerification';

const MIN = 60_000;
const START = Date.parse('2026-12-18T12:00:00Z');
const at = (min: number): string => new Date(START + min * MIN).toISOString();
const entry = (id: string, userId: string): OnlineTournamentParticipant => ({
  participantId: id, tournamentId: 't', userId, modelHash: id, modelName: id,
  signedBy: { user_id: userId, display_name: userId }, wins: 0, losses: 0, draws: 0, registeredAt: '',
});
const participants = [entry('a', 'host'), entry('b', 'u2'), entry('c', 'u3')];
const tournament = { hostId: 'host', absenceTimeoutMinutes: 5 };
const match = (x: string, o: string, reportedBy: string, over: Partial<OnlineTournamentMatch> = {}): OnlineTournamentMatch => ({
  matchId: `${x}${o}`, tournamentId: 't', playerXId: x, playerOId: o, gameIndex: 0, winner: 'X', moveCount: 0, moveLog: [],
  reportedBy, createdAt: at(0), seed: 1, budgetVersion: BUDGET_VERSION, movesHash: 'h', verificationStatus: 'unverified',
  verifiedBy: null, verifiedAt: null, ...over,
});
const from = (m: OnlineTournamentMatch, myUserId: string, others: OnlineTournamentMatch[] = []) =>
  mayVerifyFrom(m, { tournament, participants, matches: [m, ...others], myUserId });

describe('deriveGameSeed', () => {
  it('is the seed the database derives (tournament_verification.test.sql)', () => {
    const id = (s: string): string => `00000000-0000-0000-0000-0000000000${s}`;
    expect(deriveGameSeed(id('e1'), { playerXId: id('c1'), playerOId: id('c2'), gameIndex: 0 })).toBe(2249180821461589);
  });
});

describe('mayVerifyFrom', () => {
  it('lets the opponent verify right away and never the reporter', () => {
    const m = match('b', 'c', 'u2');
    expect(from(m, 'u3')).toBe(0);
    expect(from(m, 'u2')).toBeNull();
  });

  it('lets only the host stand in, once the opponent has been absent for the timeout', () => {
    const m = match('b', 'c', 'u2');
    expect(from(m, 'host')).toBe(START + 5 * MIN);
    // u3 reported something at minute 3: the absence starts over from there.
    expect(from(m, 'host', [match('c', 'a', 'u3', { createdAt: at(3) })])).toBe(START + 8 * MIN);
    expect(from(match('a', 'b', 'u2', { playerXId: 'b', playerOId: 'a' }), 'u3')).toBeNull();
  });

  it('lets another entrant stand in when the host reported the game', () => {
    expect(from(match('a', 'b', 'host'), 'u3')).toBe(START + 5 * MIN);
    expect(from(match('a', 'b', 'host'), 'stranger')).toBeNull();
  });

  it('after a host takeover, the other side verifies', () => {
    expect(from(match('b', 'c', 'host'), 'u3')).toBe(0);
    // The host took over u2's game against the host: u2 is the opponent.
    expect(from(match('b', 'a', 'host'), 'u2')).toBe(0);
  });

  it('skips games this engine cannot reproduce', () => {
    expect(from(match('b', 'c', 'u2', { seed: null }), 'u3')).toBeNull();
    expect(from(match('b', 'c', 'u2', { budgetVersion: BUDGET_VERSION + 1 }), 'u3')).toBeNull();
    expect(from(match('b', 'c', 'u2', { verificationStatus: 'unverifiable' }), 'u3')).toBeNull();
  });
});

describe('disputed games', () => {
  const disputed = match('b', 'c', 'u2', { verificationStatus: 'disputed', verifiedBy: 'u3', verifiedAt: at(1) });
  const input = (m: OnlineTournamentMatch, myUserId: string) => ({ tournament, participants, matches: [m], myUserId });

  it('are settled by the host, only when asked', () => {
    expect(canSettleDispute(disputed, input(disputed, 'host'))).toBe(true);
    expect(canSettleDispute(disputed, input(disputed, 'u3'))).toBe(false);
    expect(verificationsForNode(input(disputed, 'host'), new Set(), START)).toEqual([]);
    expect(verificationsForNode(input(disputed, 'host'), new Set([disputed.matchId]), START)).toEqual([disputed]);
  });

  it('are settled by another entrant on its own when the host is a party', () => {
    const own = match('a', 'b', 'host', { verificationStatus: 'disputed', verifiedBy: 'u2', verifiedAt: at(1) });
    expect(canSettleDispute(own, input(own, 'host'))).toBe(false);
    expect(verificationsForNode(input(own, 'u3'), new Set(), START)).toEqual([own]);
  });
});

describe('what counts', () => {
  it('counts verified and unverifiable games, unverified ones after the timeout, disputed ones never', () => {
    const counts = (verificationStatus: OnlineTournamentMatch['verificationStatus'], min: number) =>
      countsInStandings(match('b', 'c', 'u2', { verificationStatus }), tournament, START + min * MIN);
    expect([counts('verified', 0), counts('unverifiable', 0), counts('unverified', 4), counts('unverified', 5), counts('disputed', 99)])
      .toEqual([true, true, false, true, false]);
  });

  it('closes the tournament when every game is reported and no timeout is pending', () => {
    const games = [
      match('b', 'c', 'u2', { verificationStatus: 'verified', createdAt: at(50) }),
      match('a', 'b', 'host', { createdAt: at(2) }),
      match('a', 'c', 'host', { verificationStatus: 'disputed', verifiedAt: at(4) }),
    ];
    expect(tournamentSettlesAt(games, tournament, 4)).toBeNull();
    expect(tournamentSettlesAt(games, tournament, 3)).toBe(START + 9 * MIN);
  });
});
