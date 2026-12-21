import { describe, expect, it } from 'vitest';
import i18n from '@/services/i18n';
import type { TournamentProgressEvent, TournamentSummary } from '@ultimate-tricki/types';
import {
  EMPTY_LIVE_TOURNAMENT,
  applyProgressEvent,
  applySummary,
  computeStandings,
} from '@/utils/tournamentLive';
import { buildModelLabels, describeMatchResult } from '@/utils/tournamentLabels';
import type { LiveMatch, LiveTournament } from '@/utils/tournamentLive';

const models = [
  { id: 'a', name: 'Alpha' },
  { id: 'b', name: 'Beta' },
  { id: 'c', name: 'Gamma' },
];

const ended = (matchId: string, x: string, o: string, result: LiveMatch['result']): LiveMatch => ({
  matchId, modelXId: x, modelOId: o, gameIndex: 0, status: 'ended', result,
});

const ev = (
  matchId: string,
  status: 'started' | 'ended',
  x = 'a',
  o = 'b',
  result: TournamentProgressEvent['result'] = null,
  completed = 0,
): TournamentProgressEvent => ({
  tournamentId: 't1', matchId, status, modelXId: x, modelOId: o, gameIndex: 0, result, completed, total: 6, moveTimingsMs: null, timedOutMoves: null,
});

describe('computeStandings', () => {
  it('starts every model at zero, in the given order', () => {
    expect(computeStandings(models, []).map((r) => [r.modelId, r.wins, r.losses, r.draws])).toEqual([
      ['a', 0, 0, 0], ['b', 0, 0, 0], ['c', 0, 0, 0],
    ]);
  });

  it('counts wins, losses and draws for both sides of an ended match', () => {
    const rows = computeStandings(models, [
      ended('m1', 'a', 'b', 'x_wins'),
      ended('m2', 'b', 'a', 'o_wins'),
      ended('m3', 'a', 'c', 'draw'),
      ended('m4', 'c', 'b', 'o_wins'),
    ]);
    const by = Object.fromEntries(rows.map((r) => [r.modelId, r]));
    expect(by.a).toMatchObject({ wins: 2, losses: 0, draws: 1 });
    expect(by.b).toMatchObject({ wins: 1, losses: 2, draws: 0 });
    expect(by.c).toMatchObject({ wins: 0, losses: 1, draws: 1 });
  });

  it('ignores running matches and unknown models', () => {
    const running: LiveMatch = { matchId: 'r', modelXId: 'a', modelOId: 'b', gameIndex: 0, status: 'running', result: null };
    const rows = computeStandings(models, [running, ended('m', 'a', 'zzz', 'x_wins')]);
    expect(rows.every((r) => r.wins + r.losses + r.draws === 0)).toBe(true);
  });

  it('sorts by wins, then draws, then fewer losses', () => {
    const rows = computeStandings(models, [ended('m1', 'c', 'a', 'x_wins'), ended('m2', 'c', 'b', 'draw')]);
    expect(rows.map((r) => r.modelId)).toEqual(['c', 'b', 'a']);
  });
});

describe('applyProgressEvent', () => {
  it('adds a started match, records progress and follows it when nothing is followed', () => {
    const live = applyProgressEvent(EMPTY_LIVE_TOURNAMENT, ev('m1', 'started'));
    expect(live).toMatchObject({ tournamentId: 't1', total: 6, followedMatchId: 'm1' });
    expect(live.matches).toEqual([{ matchId: 'm1', modelXId: 'a', modelOId: 'b', gameIndex: 0, status: 'running', result: null }]);
  });

  it('keeps following the same match while others start (no flicker)', () => {
    let live = applyProgressEvent(EMPTY_LIVE_TOURNAMENT, ev('m1', 'started'));
    live = applyProgressEvent(live, ev('m2', 'started', 'b', 'a'));
    expect(live.followedMatchId).toBe('m1');
    expect(live.matches).toHaveLength(2);
  });

  it('moves to the most recently started running match when the followed one ends', () => {
    let live = applyProgressEvent(EMPTY_LIVE_TOURNAMENT, ev('m1', 'started'));
    live = applyProgressEvent(live, ev('m2', 'started', 'b', 'a'));
    live = applyProgressEvent(live, ev('m3', 'started', 'a', 'c'));
    live = applyProgressEvent(live, ev('m1', 'ended', 'a', 'b', 'x_wins', 1));
    expect(live.followedMatchId).toBe('m3');
    expect(live.completed).toBe(1);
    expect(live.matches[0]).toMatchObject({ status: 'ended', result: 'x_wins' });
  });

  it('follows nothing when the last running match ends', () => {
    let live = applyProgressEvent(EMPTY_LIVE_TOURNAMENT, ev('m1', 'started'));
    live = applyProgressEvent(live, ev('m1', 'ended', 'a', 'b', 'draw', 1));
    expect(live.followedMatchId).toBeNull();
  });

  it('does not duplicate a started match and never lowers `completed`', () => {
    let live = applyProgressEvent(EMPTY_LIVE_TOURNAMENT, ev('m1', 'started'));
    live = applyProgressEvent(live, ev('m1', 'started'));
    expect(live.matches).toHaveLength(1);
    live = applyProgressEvent(live, ev('m2', 'ended', 'b', 'a', 'draw', 3));
    live = applyProgressEvent(live, ev('m1', 'ended', 'a', 'b', 'draw', 2));
    expect(live.completed).toBe(3);
  });

  it('adds a match that only reports `ended` (missed start)', () => {
    const live = applyProgressEvent(EMPTY_LIVE_TOURNAMENT, ev('m9', 'ended', 'a', 'b', 'o_wins', 1));
    expect(live.matches).toEqual([ended('m9', 'a', 'b', 'o_wins')]);
  });

  it('ignores events of another tournament', () => {
    const live = applyProgressEvent(EMPTY_LIVE_TOURNAMENT, ev('m1', 'started'));
    const other: TournamentProgressEvent = { ...ev('mx', 'started'), tournamentId: 't2' };
    expect(applyProgressEvent(live, other)).toBe(live);
  });

  it('does not mutate its input', () => {
    const live: LiveTournament = applyProgressEvent(EMPTY_LIVE_TOURNAMENT, ev('m1', 'started'));
    const snapshot = JSON.stringify(live);
    applyProgressEvent(live, ev('m1', 'ended', 'a', 'b', 'draw', 1));
    expect(JSON.stringify(live)).toBe(snapshot);
  });
});

describe('applySummary', () => {
  it('replaces the live matches with the authoritative schedule and completes the run', () => {
    const summary: TournamentSummary = {
      tournamentId: 't1', outcome: 'completed', gamesPerPairing: 10, totalMatches: 2, standings: [],
      matches: [
        { matchId: 'm1', modelXId: 'a', modelOId: 'b', gameIndex: 0, result: 'x_wins' },
        { matchId: 'm2', modelXId: 'b', modelOId: 'a', gameIndex: 1, result: 'draw' },
      ],
    };
    const live = applySummary(applyProgressEvent(EMPTY_LIVE_TOURNAMENT, ev('m1', 'started')), summary);
    expect(live).toMatchObject({ completed: 2, total: 2, followedMatchId: null });
    expect(live.matches.map((m) => [m.matchId, m.gameIndex, m.status, m.result])).toEqual([
      ['m1', 0, 'ended', 'x_wins'], ['m2', 1, 'ended', 'draw'],
    ]);
  });
});

describe('labels and results', () => {
  it('suffixes a short hash only when two models share a name', () => {
    const labels = buildModelLabels([
      { id: 'abcdef123', name: 'Twin' }, { id: '999999zzz', name: 'Twin' }, { id: 'c', name: 'Solo' },
    ]);
    expect(labels).toEqual({ abcdef123: 'Twin (abcdef)', '999999zzz': 'Twin (999999)', c: 'Solo' });
  });

  it('words a result from the winner', () => {
    expect(describeMatchResult(i18n.t, null, 'A', 'B')).toBe('In progress');
    expect(describeMatchResult(i18n.t, 'draw', 'A', 'B')).toBe('Draw');
    expect(describeMatchResult(i18n.t, 'x_wins', 'A', 'B')).toBe('A won');
    expect(describeMatchResult(i18n.t, 'o_wins', 'A', 'B')).toBe('B won');
  });
});
