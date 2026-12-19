// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { UNLIMITED, timed } from '@ultimate-tricki/game-core';

const saveMatch = vi.hoisted(() => vi.fn(async () => ({ id: 'saved' })));
const saveMatchMoves = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { matches: { saveMatch, saveMatchMoves } } }));

import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { useSaveCompletedMatch } from '../useSaveCompletedMatch';
import { useSaveRelayedOnlineMatch } from '../useSaveRelayedOnlineMatch';
import { matchSeconds } from '@/utils/matchDuration';

const session = { userId: 'u1', email: '', accessToken: 'jwt', refreshToken: '', expiresAt: 0, isAnonymous: false };
const saved = (): { durationSeconds: number; startedAt: string; endedAt: string } => (saveMatch.mock.calls[0] as unknown as [{ durationSeconds: number; startedAt: string; endedAt: string }])[0];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-19T10:00:00Z'));
  saveMatch.mockClear();
  useUserStore.setState({ session, isGuest: false, profile: null, refreshAfterMatch: vi.fn().mockResolvedValue(undefined) } as never);
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('saved match duration', () => {
  it('an unlimited local game saves its real duration, and shows the same one', async () => {
    useGameStore.getState().startLocalGame('A', 'B', UNLIMITED);
    const { rerender } = renderHook(() => useSaveCompletedMatch(useGameStore.getState().gameWinner));
    vi.advanceTimersByTime(125_000);
    act(() => useGameStore.getState().applyServerTermination('X', 'resignation'));
    rerender();
    await act(async () => {});
    expect(saved().durationSeconds).toBe(125);
    expect(new Date(saved().endedAt).getTime() - new Date(saved().startedAt).getTime()).toBe(125_000);
    expect(matchSeconds(useGameStore.getState(), Date.now())).toBe(125);
  });

  it('a timed AI game saves the time it really took, not the clock the players used', async () => {
    useGameStore.getState().startAiGame('A', 'builtin.flat_mc.easy', timed(600, 0));
    const { rerender } = renderHook(() => useSaveCompletedMatch(useGameStore.getState().gameWinner));
    vi.advanceTimersByTime(42_000);
    act(() => useGameStore.getState().applyServerTermination('X', 'resignation'));
    rerender();
    await act(async () => {});
    expect(saved().durationSeconds).toBe(42);
  });

  it('an online match against a guest (saved by the host) no longer stores 0', async () => {
    useNetworkStore.setState({ isHost: true, wasAuthoritative: false });
    useGameStore.getState().startOnlineGame('A', 'B', UNLIMITED);
    const { rerender } = renderHook(() => useSaveRelayedOnlineMatch(useGameStore.getState().gameWinner));
    vi.advanceTimersByTime(75_000);
    act(() => useGameStore.getState().applyServerTermination('O', 'resignation'));
    rerender();
    await act(async () => {});
    expect(saved().durationSeconds).toBe(75);
  });

  it('an authoritative online match is left to the server', async () => {
    useNetworkStore.setState({ isHost: true, wasAuthoritative: true });
    useGameStore.getState().startOnlineGame('A', 'B', UNLIMITED);
    const { rerender } = renderHook(() => useSaveRelayedOnlineMatch(useGameStore.getState().gameWinner));
    act(() => useGameStore.getState().applyServerTermination('O', 'resignation'));
    rerender();
    await act(async () => {});
    expect(saveMatch).not.toHaveBeenCalled();
  });
});
