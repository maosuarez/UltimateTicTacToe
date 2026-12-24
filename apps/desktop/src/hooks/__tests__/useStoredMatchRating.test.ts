// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';

const findMatch = vi.hoisted(() => vi.fn());
vi.mock('@/services/supabase.service', () => ({ supabaseService: { matches: { findMatch } } }));

import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useRatingResultStore } from '@/stores/ratingResult.store';
import { useUserStore } from '@/stores/userStore';
import { useStoredMatchRefresh } from '@/hooks/useStoredMatchRefresh';

// What the profile read after the match returns; null makes the refresh fail.
let profileRating: number | null = null;
const refreshAfterMatch = vi.fn(async () => {
  useUserStore.setState(profileRating === null
    ? { error: 'offline' }
    : { error: null, profile: { rating: profileRating } as never });
});
const session = { userId: 'u1', email: '', accessToken: 'jwt', refreshToken: '', expiresAt: 0, isAnonymous: false };
const stored = (x: number, o: number, patch: Record<string, unknown> = {}) =>
  ({ id: 'm1', mode: 'online', playerXId: 'u1', playerOId: 'u2', ratingChangeX: x, ratingChangeO: o, ...patch });
const settle = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const result = () => useRatingResultStore.getState().result;

function startMatch(matchId: string, side: 'X' | 'O'): void {
  useNetworkStore.setState({ mySide: side });
  useNetworkStore.getState().attachActiveMatch(matchId);
  useGameStore.getState().startOnlineGame('Ana', 'Bob', TIME_PRESETS.blitz);
  useGameStore.getState().makeMove(4, 4);
  useGameStore.getState().makeMove(4, 0);
}
const endMatch = (winner: 'X' | 'O'): void => act(() => useGameStore.getState().applyServerTermination(winner, 'resignation'));

beforeEach(() => {
  vi.useFakeTimers();
  findMatch.mockReset();
  refreshAfterMatch.mockClear();
  profileRating = null;
  useUserStore.setState({ session, isGuest: false, profile: null, error: null, refreshAfterMatch });
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
  useRatingResultStore.getState().clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('rating result of an online match', () => {
  it.each([
    ['a gain', 'X', 'X', 24, -24, 1024],
    ['a loss', 'O', 'X', -24, 24, 1176],
  ] as const)('publishes %s as stored by the server', async (_n, side, winner, x, o, expected) => {
    findMatch.mockResolvedValue(stored(x, o));
    profileRating = expected;
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    startMatch('m1', side);
    await settle(0);
    endMatch(winner);
    expect(result()).toEqual({ status: 'waiting' });
    await settle(0);
    expect(result()).toEqual({ status: 'rated', change: side === 'X' ? x : o, newRating: expected });
  });

  it('publishes a zero change as rated', async () => {
    findMatch.mockResolvedValue(stored(0, 0));
    profileRating = 1000;
    renderHook(() => useStoredMatchRefresh());
    startMatch('m1', 'X');
    await settle(0);
    endMatch('X');
    await settle(0);
    expect(result()).toEqual({ status: 'rated', change: 0, newRating: 1000 });
  });

  it('keeps the change when the new rating cannot be read', async () => {
    findMatch.mockResolvedValue(stored(16, -16));
    profileRating = null;
    renderHook(() => useStoredMatchRefresh());
    startMatch('m1', 'X');
    await settle(0);
    endMatch('X');
    await settle(0);
    expect(result()).toEqual({ status: 'rated', change: 16, newRating: null });
  });

  it('says unrated when the stored match did not affect ratings', async () => {
    findMatch.mockResolvedValue(stored(0, 0, { playerOId: null }));
    renderHook(() => useStoredMatchRefresh());
    startMatch('m1', 'X');
    await settle(0);
    endMatch('X');
    await settle(0);
    expect(result()).toEqual({ status: 'unrated' });
  });

  it('says unrated for a casual match between two accounts', async () => {
    findMatch.mockResolvedValue(stored(0, 0, { isRated: false }));
    renderHook(() => useStoredMatchRefresh());
    startMatch('m1', 'X');
    await settle(0);
    endMatch('X');
    await settle(0);
    expect(result()).toEqual({ status: 'unrated' });
  });

  it('shows no number while waiting and gives up as unavailable', async () => {
    findMatch.mockResolvedValue(null);
    renderHook(() => useStoredMatchRefresh());
    startMatch('m1', 'X');
    await settle(0);
    endMatch('X');
    await settle(3000);
    expect(result()).toEqual({ status: 'waiting' });
    await settle(20_000);
    expect(result()).toEqual({ status: 'unavailable' });
  });

  it('is unrated for a hot-seat match and for a match that was never authoritative', async () => {
    renderHook(() => useStoredMatchRefresh());
    act(() => useGameStore.getState().startLocalGame('A', 'B', TIME_PRESETS.blitz));
    act(() => useGameStore.setState({ gameWinner: 'X' }));
    expect(result()).toEqual({ status: 'unrated' });
    act(() => useGameStore.getState().resetGame());
    expect(result()).toBeNull();
    useNetworkStore.getState().reset();
    useGameStore.getState().startOnlineGame('Ana', 'Bob', TIME_PRESETS.blitz);
    act(() => useGameStore.getState().applyServerTermination('X', 'resignation'));
    expect(result()).toEqual({ status: 'unrated' });
    expect(findMatch).not.toHaveBeenCalled();
  });

  it('never shows a late answer from an earlier match in the next one', async () => {
    const answers = new Map<string, (m: unknown) => void>();
    findMatch.mockImplementation((id: string) => new Promise((resolve) => answers.set(id, resolve)));
    profileRating = 1500;
    renderHook(() => useStoredMatchRefresh());
    startMatch('m1', 'X');
    await settle(0);
    endMatch('X');
    await settle(0);
    act(() => useGameStore.getState().resetGame());
    useNetworkStore.getState().reset();
    startMatch('m2', 'X');
    await settle(0);
    expect(result()).toBeNull();
    endMatch('O');
    await settle(0);
    expect(result()).toEqual({ status: 'waiting' });

    answers.get('m1')?.(stored(24, -24, { id: 'm1' }));
    await settle(0);
    expect(result()).toEqual({ status: 'waiting' });

    answers.get('m2')?.(stored(-12, 12, { id: 'm2' }));
    await settle(0);
    expect(result()).toEqual({ status: 'rated', change: -12, newRating: 1500 });
  });
});
