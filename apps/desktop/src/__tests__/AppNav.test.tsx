import { describe, expect, it } from 'vitest';
import { shouldConfirmLeavingTournament, shouldTeardownFinishedMatch, visibleGameNavKeys } from '@/utils/gameNav';

const keys = (...args: Parameters<typeof visibleGameNavKeys>): string[] => [...visibleGameNavKeys(...args)].sort();

describe('visibleGameNavKeys — match lifecycle', () => {
  it('idle: create and join', () => {
    expect(keys(false, null, null, 'idle', 'home')).toEqual(['create', 'join']);
  });

  it('waiting in lobby: lobby only', () => {
    expect(keys(false, null, 'ABC123', 'lobby', 'lobby')).toEqual(['lobby']);
    expect(keys(false, null, 'ABC123', 'lobby', 'home')).toEqual(['lobby']);
  });

  it('match underway: play only, on any screen', () => {
    expect(keys(true, null, null, 'idle', 'game')).toEqual(['play']);
    expect(keys(true, null, 'ABC123', 'playing', 'home')).toEqual(['play']);
  });

  it('match over on the game screen: play stays to review the result', () => {
    expect(keys(true, 'X', null, 'idle', 'game')).toEqual(['play']);
    expect(keys(true, 'draw', 'ABC123', 'playing', 'game')).toEqual(['play']);
  });

  it('match over after leaving the game screen: create and join', () => {
    expect(keys(true, 'O', null, 'idle', 'home')).toEqual(['create', 'join']);
    expect(keys(false, null, null, 'idle', 'home')).toEqual(['create', 'join']);
  });
});

describe('shouldTeardownFinishedMatch', () => {
  it('tears down a finished match when leaving the game screen', () => {
    expect(shouldTeardownFinishedMatch('home', 'X')).toBe(true);
    expect(shouldTeardownFinishedMatch('profile', 'draw')).toBe(true);
    expect(shouldTeardownFinishedMatch('replays', 'O')).toBe(true);
  });

  it('keeps the match when staying on the game screen or while it is still underway', () => {
    expect(shouldTeardownFinishedMatch('game', 'X')).toBe(false);
    expect(shouldTeardownFinishedMatch('home', null)).toBe(false);
    expect(shouldTeardownFinishedMatch('replay', 'O')).toBe(false);
  });
});

describe('shouldConfirmLeavingTournament', () => {
  it('asks only when leaving the tournament view during a run', () => {
    expect(shouldConfirmLeavingTournament('tournament', 'home', true)).toBe(true);
    expect(shouldConfirmLeavingTournament('tournament', 'tournament', true)).toBe(false);
    expect(shouldConfirmLeavingTournament('tournament', 'home', false)).toBe(false);
    expect(shouldConfirmLeavingTournament('home', 'game', true)).toBe(false);
  });
});
