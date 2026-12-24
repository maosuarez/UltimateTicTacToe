import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';

const findMatch = vi.hoisted(() => vi.fn());
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { matches: { findMatch } },
  isSupabaseConfigured: () => true,
}));

import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { useStoredMatchRefresh } from '../useStoredMatchRefresh';

const stored = { id: 'm1' };
const version = (): number => useUserStore.getState().profileVersion;
const settle = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

function startMatch(): void {
  useNetworkStore.getState().attachActiveMatch('m1');
  useGameStore.getState().startOnlineGame('Ana', 'Bob', TIME_PRESETS.blitz);
  useGameStore.getState().makeMove(4, 4);
  useGameStore.getState().makeMove(4, 0);
}

beforeEach(() => {
  vi.useFakeTimers();
  findMatch.mockReset();
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
  startMatch();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('useStoredMatchRefresh', () => {
  it('does not look for a match the server does not keep, because one player never moved', async () => {
    useGameStore.getState().startOnlineGame('Ana', 'Bob', TIME_PRESETS.blitz);
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.getState().applyServerTermination('X', 'abandonment'));
    await settle(5000);
    expect(findMatch).not.toHaveBeenCalled();
  });

  it('does nothing while the match is running', async () => {
    renderHook(() => useStoredMatchRefresh());
    await settle(5000);
    expect(findMatch).not.toHaveBeenCalled();
  });

  it.each(['resignation', 'timeout', 'abandonment'] as const)('refreshes once the server stored a match ended by %s', async (reason) => {
    findMatch.mockResolvedValue(stored);
    const before = version();
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.getState().applyServerTermination('O', reason));
    await settle(0);
    expect(findMatch).toHaveBeenCalledWith('m1');
    expect(version()).toBe(before + 1);
  });

  it('refreshes after a board win even when the winner already cleared the match id', async () => {
    findMatch.mockResolvedValue(stored);
    const before = version();
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => { useGameStore.setState({ gameWinner: 'X' }); useNetworkStore.getState().clearActiveMatch(); });
    await settle(0);
    expect(version()).toBe(before + 1);
  });

  it('refreshes after a draw', async () => {
    findMatch.mockResolvedValue(stored);
    const before = version();
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.setState({ gameWinner: 'draw' }));
    await settle(0);
    expect(version()).toBe(before + 1);
  });

  it('waits for the stored match when it appears on a later read', async () => {
    findMatch.mockResolvedValueOnce(null).mockResolvedValue(stored);
    const before = version();
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.getState().applyServerTermination('X', 'resignation'));
    await settle(0);
    expect(findMatch).toHaveBeenCalledTimes(1);
    expect(version()).toBe(before);
    await settle(1000);
    expect(findMatch).toHaveBeenCalledTimes(2);
    expect(version()).toBe(before + 1);
  });

  it('stops after a limited number of reads and still refreshes once, without an error', async () => {
    findMatch.mockResolvedValue(null);
    const before = version();
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.getState().applyServerTermination('X', 'timeout'));
    await settle(20_000);
    expect(findMatch).toHaveBeenCalledTimes(6);
    expect(version()).toBe(before + 1);
  });

  it('ignores a match that was never authoritative', async () => {
    useNetworkStore.getState().clearActiveMatch();
    renderHook(() => useStoredMatchRefresh());
    await settle(0);
    act(() => useGameStore.getState().applyServerTermination('X', 'resignation'));
    await settle(5000);
    expect(findMatch).not.toHaveBeenCalled();
  });
});
