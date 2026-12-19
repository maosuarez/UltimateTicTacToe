import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIME_PRESETS, UNLIMITED, timed } from '@ultimate-tricki/game-core';
import type { ActiveMatchSnapshot } from '@ultimate-tricki/types';
import { useGameStore } from '../gameStore';
import { useNetworkStore } from '../network.store';
import { matchSeconds, resumedStartMs } from '@/utils/matchDuration';

const store = useGameStore.getState;
const seconds = (): number => matchSeconds(store(), Date.now());

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-19T10:00:00Z'));
  useNetworkStore.getState().reset();
  store().resetGame();
});
afterEach(() => vi.useRealTimers());

describe('match duration', () => {
  it('counts from the start of an unlimited game, which has no clock to go by', () => {
    store().startLocalGame('A', 'B', UNLIMITED);
    vi.advanceTimersByTime(95_000);
    expect(seconds()).toBe(95);
  });

  it('counts the real time of a timed game, not the clock the players used', () => {
    store().startLocalGame('A', 'B', timed(300, 0));
    vi.advanceTimersByTime(40_000);
    store().tickTimer();
    expect(store().timeX).toBe(299); // one tick of clock
    expect(seconds()).toBe(40);
  });

  it('stops at the end of the game, whatever decided it', () => {
    store().startAiGame('A', 'builtin.flat_mc.easy', TIME_PRESETS.blitz);
    vi.advanceTimersByTime(30_000);
    store().applyServerTermination('X', 'resignation');
    vi.advanceTimersByTime(600_000); // result window, replay, ...
    expect(seconds()).toBe(30);
  });

  it('stops when a clock runs out', () => {
    store().startLocalGame('A', 'B', timed(1, 0));
    vi.advanceTimersByTime(1_000);
    store().tickTimer();
    expect(store().gameWinner).toBe('O');
    vi.advanceTimersByTime(60_000);
    expect(seconds()).toBe(1);
  });

  it('keeps the time spent in a replay while the game is still open', () => {
    store().startLocalGame('A', 'B', UNLIMITED);
    vi.advanceTimersByTime(10_000);
    // the page is hidden meanwhile, nothing pauses the game
    vi.advanceTimersByTime(50_000);
    expect(seconds()).toBe(60);
  });

  it('starts over with a new game and clears when reset', () => {
    store().startLocalGame('A', 'B', UNLIMITED);
    vi.advanceTimersByTime(20_000);
    store().applyServerTermination('O', 'resignation');
    store().startLocalGame('A', 'B', UNLIMITED);
    expect(store().endedAtMs).toBeNull();
    expect(seconds()).toBe(0);
    store().resetGame();
    expect(store().startedAtMs).toBeNull();
    expect(seconds()).toBe(0);
  });

  it('a resumed online match counts from its original start', () => {
    store().startOnlineGame('A', 'B', UNLIMITED, Date.now() - 125_000);
    expect(seconds()).toBe(125);
  });
});

describe('resumedStartMs', () => {
  const now = Date.parse('2026-12-19T10:00:00Z');
  const snapshot = (over: Partial<ActiveMatchSnapshot>): ActiveMatchSnapshot => ({
    id: 'm', playerXId: 'a', playerOId: 'b', playerXName: 'A', playerOName: 'B', currentTurn: 'X',
    timeRemainingX: 280, timeRemainingO: 270, lastTurnStartedAt: '', turnElapsedSeconds: 5,
    timeControl: timed(300, 0), isRated: true, moveCount: 4, moves: [], ...over,
  });

  it('uses the time the server measured, whatever the local clock says', () => {
    expect(resumedStartMs(snapshot({ elapsedSeconds: 600 }), now)).toBe(now - 600_000);
    expect(resumedStartMs(snapshot({ elapsedSeconds: 0 }), now)).toBe(now);
  });

  it('estimates from the clocks for a server that does not send it', () => {
    expect(resumedStartMs(snapshot({}), now)).toBe(now - (50 + 5) * 1000);
  });

  it('has nothing to estimate from for an unlimited match', () => {
    expect(resumedStartMs(snapshot({ timeControl: UNLIMITED, turnElapsedSeconds: 0 }), now)).toBe(now);
  });
});
