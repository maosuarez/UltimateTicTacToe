import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIME_PRESETS, UNLIMITED, timed } from '@ultimate-tricki/game-core';
import { useGameStore } from '../gameStore';
import { useNetworkStore } from '../network.store';

const store = useGameStore.getState;
const network = useNetworkStore.getState;
const clocks = (): [number, number] => [store().timeX, store().timeO];
const tick = (times: number): void => { for (let i = 0; i < times; i++) store().tickTimer(); };

beforeEach(() => {
  vi.useFakeTimers();
  network().reset();
});
afterEach(() => vi.useRealTimers());

describe('game clocks', () => {
  it('adds the increment to the mover after a valid local move only', () => {
    store().startLocalGame('A', 'B', TIME_PRESETS.blitz);
    tick(10);
    expect(clocks()).toEqual([290, 300]);
    store().makeMove(0, 1);
    expect(clocks()).toEqual([293, 300]);
    store().makeMove(0, 1); // not the active board
    expect(clocks()).toEqual([293, 300]);
    tick(1);
    store().makeMove(1, 1);
    expect(clocks()).toEqual([293, 302]);
  });

  it('adds the increment of both sides in a relayed online match', () => {
    store().startOnlineGame('A', 'B', timed(420, 4));
    store().makeMove(0, 1);
    store().applyRemoteMove(1, 1);
    expect(clocks()).toEqual([424, 424]);
  });

  it('leaves the increment to the server in an authoritative match', () => {
    store().startOnlineGame('A', 'B', TIME_PRESETS.blitz);
    network().setActiveMatch('m', TIME_PRESETS.blitz);
    vi.advanceTimersByTime(10_000);
    store().tickTimer();
    store().makeMove(0, 1);
    expect(clocks()).toEqual([290, 300]);
    network().applyClockSync({ moveCount: 1, nextTurn: 'O', timeRemainingX: 293, timeRemainingO: 300 });
    store().tickTimer();
    expect(clocks()).toEqual([293, 300]);
  });

  it('discounts the part of the turn spent before a resume', () => {
    store().startOnlineGame('A', 'B', TIME_PRESETS.blitz);
    network().applyClockSync({ moveCount: 1, nextTurn: 'O', timeRemainingX: 293, timeRemainingO: 300, turnElapsedSeconds: 20 });
    store().tickTimer();
    expect(clocks()).toEqual([293, 280]);
  });

  it.each(['startLocalGame', 'startOnlineGame'] as const)('never expires without a limit (%s)', (start) => {
    store()[start]('A', 'B', UNLIMITED);
    if (start === 'startOnlineGame') network().setActiveMatch('m', UNLIMITED);
    vi.advanceTimersByTime(20_000_000);
    tick(20_000);
    expect(store().gameWinner).toBeNull();
    expect(clocks()).toEqual([9999, 9999]);
  });
});
