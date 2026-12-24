// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';

const findMatch = vi.hoisted(() => vi.fn());
vi.mock('@/services/supabase.service', () => ({ supabaseService: { matches: { findMatch } } }));

import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { useStoredMatchRefresh } from '@/hooks/useStoredMatchRefresh';

const refreshAfterMatch = vi.fn().mockResolvedValue(undefined);
const session = { userId: 'u1', email: '', accessToken: 'jwt', refreshToken: '', expiresAt: 0, isAnonymous: false };
const settle = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  findMatch.mockReset();
  refreshAfterMatch.mockClear();
  useUserStore.setState({ session, isGuest: false, refreshAfterMatch });
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
  useNetworkStore.getState().attachActiveMatch('m1');
  useGameStore.getState().startOnlineGame('Ana', 'Bob', TIME_PRESETS.blitz);
  useGameStore.getState().makeMove(4, 4);
  useGameStore.getState().makeMove(4, 0);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('useStoredMatchRefresh', () => {
  it('does not refresh from the winning move alone: it waits until the match is stored', async () => {
    findMatch.mockResolvedValueOnce(null).mockResolvedValue({ id: 'm1' });
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => { useGameStore.setState({ gameWinner: 'X' }); useNetworkStore.getState().clearActiveMatch(); });
    await settle(0);
    expect(findMatch).toHaveBeenCalledTimes(1);
    expect(refreshAfterMatch).not.toHaveBeenCalled();
    await settle(1000);
    expect(findMatch).toHaveBeenCalledTimes(2);
    expect(refreshAfterMatch).toHaveBeenCalledWith('u1');
  });

  it.each(['resignation', 'timeout', 'abandonment'] as const)('refreshes after a match ended by %s', async (reason) => {
    findMatch.mockResolvedValue({ id: 'm1' });
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.getState().applyServerTermination('O', reason));
    await settle(0);
    expect(refreshAfterMatch).toHaveBeenCalledTimes(1);
  });

  it('does not look for a match the server does not keep, because one player never moved', async () => {
    useGameStore.getState().startOnlineGame('Ana', 'Bob', TIME_PRESETS.blitz);
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.getState().applyServerTermination('X', 'abandonment'));
    await settle(5000);
    expect(findMatch).not.toHaveBeenCalled();
  });

  it('gives up after a limited number of reads but still refreshes once', async () => {
    findMatch.mockResolvedValue(null);
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.getState().applyServerTermination('X', 'timeout'));
    await settle(20_000);
    expect(findMatch).toHaveBeenCalledTimes(6);
    expect(refreshAfterMatch).toHaveBeenCalledTimes(1);
  });

  it('does nothing for a guest', async () => {
    useUserStore.setState({ isGuest: true });
    findMatch.mockResolvedValue({ id: 'm1' });
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.getState().applyServerTermination('X', 'resignation'));
    await settle(0);
    expect(refreshAfterMatch).not.toHaveBeenCalled();
  });
});
