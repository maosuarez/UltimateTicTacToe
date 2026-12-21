// onlineVerification.ts — pure rules of peer verification for online
// tournaments (openspec/changes/archive/2026-12-21-verify-online-tournament-results). A game is
// deterministic, so another participant's device replays it and the server
// compares both. The rules of who may verify what, and when, are enforced by
// submit_game_verification (20261218000002_tournament_verification.sql); this
// module decides what THIS node should replay and what counts meanwhile.

import { sha256 } from '@ultimate-tricki/game-core';
import { BUDGET_VERSION } from '@ultimate-tricki/types';
import type { OnlineTournament, OnlineTournamentMatch, OnlineTournamentPairing, OnlineTournamentParticipant } from '@ultimate-tricki/types';

type Clock = Pick<OnlineTournament, 'absenceTimeoutMinutes'>;
type Counted = Pick<OnlineTournamentMatch, 'verificationStatus' | 'createdAt'>;

/**
 * Seed of one game, derived from its identity so nobody can pick a lucky one.
 * 52 bits. Mirrors public._tournament_game_seed, which rejects any other.
 */
export function deriveGameSeed(tournamentId: string, g: OnlineTournamentPairing): number {
  return parseInt(sha256(`${tournamentId}:${g.playerXId}:${g.playerOId}:${g.gameIndex}`).slice(0, 13), 16);
}

/** Epoch ms from which an unverified game counts as reported. */
export function countsFrom(match: Counted, tournament: Clock): number {
  return Date.parse(match.createdAt) + tournament.absenceTimeoutMinutes * 60_000;
}

export function countsInStandings(match: Counted, tournament: Clock, now: number): boolean {
  if (match.verificationStatus === 'disputed') return false;
  return match.verificationStatus !== 'unverified' || now >= countsFrom(match, tournament);
}

export interface VerificationInput {
  tournament: Pick<OnlineTournament, 'hostId' | 'absenceTimeoutMinutes'>;
  participants: readonly OnlineTournamentParticipant[];
  matches: readonly OnlineTournamentMatch[];
  myUserId: string;
}

/** The account expected to verify: the opponent of the reporter, O's owner first. */
function opponentOf(match: OnlineTournamentMatch, participants: readonly OnlineTournamentParticipant[]): string | null {
  const owner = (id: string): string | null => participants.find((p) => p.participantId === id)?.userId ?? null;
  const o = owner(match.playerOId);
  return o !== match.reportedBy ? o : owner(match.playerXId);
}

/** Epoch ms from which the opponent counts as absent for this game, so somebody else may verify it. */
function substituteFrom(match: OnlineTournamentMatch, opponent: string, input: VerificationInput): number {
  let last = Date.parse(match.createdAt);
  for (const m of input.matches) {
    if (m.reportedBy === opponent) last = Math.max(last, Date.parse(m.createdAt));
    if (m.verifiedBy === opponent && m.verifiedAt !== null) last = Math.max(last, Date.parse(m.verifiedAt));
  }
  return last + input.tournament.absenceTimeoutMinutes * 60_000;
}

/**
 * Epoch ms from which this account may verify an unverified game: 0 for the
 * opponent, the end of their absence timeout for a substitute (the host or,
 * when the host reported it, any other entrant), null when it never may.
 */
export function mayVerifyFrom(match: OnlineTournamentMatch, input: VerificationInput): number | null {
  const { myUserId, participants, tournament } = input;
  if (match.verificationStatus !== 'unverified' || match.seed === null || match.budgetVersion !== BUDGET_VERSION) return null;
  if (match.reportedBy === myUserId) return null;
  const opponent = opponentOf(match, participants);
  if (opponent === null) return null;
  if (opponent === myUserId) return 0;
  const isHost = tournament.hostId === myUserId;
  const coversHost = match.reportedBy === tournament.hostId && participants.some((p) => p.userId === myUserId);
  return isHost || coversHost ? substituteFrom(match, opponent, input) : null;
}

/** Whether this account's replay can settle a disputed game. */
export function canSettleDispute(match: OnlineTournamentMatch, input: VerificationInput): boolean {
  const { myUserId, participants, tournament } = input;
  if (match.verificationStatus !== 'disputed' || match.seed === null || match.budgetVersion !== BUDGET_VERSION) return false;
  if (match.reportedBy === myUserId || match.verifiedBy === myUserId) return false;
  if (tournament.hostId === myUserId) return true;
  const hostInvolved = match.reportedBy === tournament.hostId || match.verifiedBy === tournament.hostId;
  return hostInvolved && participants.some((p) => p.userId === myUserId);
}

/**
 * The games this node should replay now. The host settles a dispute only when
 * asked (`requested`); when the host is a party to it, any other entrant's node
 * does it on its own.
 */
export function verificationsForNode(input: VerificationInput, requested: ReadonlySet<string>, now: number): OnlineTournamentMatch[] {
  const isHost = input.tournament.hostId === input.myUserId;
  return input.matches.filter((m) => {
    if (m.verificationStatus === 'disputed') return canSettleDispute(m, input) && (!isHost || requested.has(m.matchId));
    const from = mayVerifyFrom(m, input);
    return from !== null && now >= from;
  });
}

/** When a disputed game stops holding the end of the tournament; the other states map to countsFrom. */
function settlesAt(match: OnlineTournamentMatch, tournament: Clock): number {
  if (match.verificationStatus === 'verified' || match.verificationStatus === 'unverifiable') return 0;
  if (match.verificationStatus === 'unverified') return countsFrom(match, tournament);
  return Date.parse(match.verifiedAt ?? match.createdAt) + tournament.absenceTimeoutMinutes * 60_000;
}

/** Epoch ms from which the tournament can be closed, or null while games are still unreported. */
export function tournamentSettlesAt(matches: readonly OnlineTournamentMatch[], tournament: Clock, totalGames: number): number | null {
  if (matches.length < totalGames) return null;
  return matches.reduce((latest, m) => Math.max(latest, settlesAt(m, tournament)), 0);
}
