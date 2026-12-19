// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import type { ActiveMatchSnapshot } from '@ultimate-tricki/types';

const getActiveMatch = vi.hoisted(() => vi.fn());
vi.mock('@/services/transport/ws.service', () => ({ wsService: { connect: async () => {} } }));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { matches: { getActiveMatch } } }));

import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { useGameStore } from '@/stores/gameStore';
import { matchSeconds } from '@/utils/matchDuration';
import { resumeIfActiveMatchExists } from '../useActiveMatchGuard';

const snapshot = (isRated: boolean): ActiveMatchSnapshot => ({
  id: 'm1', playerXId: 'u1', playerOId: 'u2', playerXName: 'A', playerOName: 'B', currentTurn: 'X',
  timeRemainingX: 300, timeRemainingO: 300, lastTurnStartedAt: '2026-12-18T00:00:00Z', turnElapsedSeconds: 0,
  timeControl: TIME_PRESETS.blitz, isRated, moveCount: 0, moves: [],
});

beforeEach(() => {
  useUserStore.setState({ session: { userId: 'u2' } as never });
  useNetworkStore.getState().reset();
});

describe('resuming a match', () => {
  it.each([[false], [true]])('restores the stored rated value (%s)', async (isRated) => {
    getActiveMatch.mockResolvedValue(snapshot(isRated));
    expect(await resumeIfActiveMatchExists()).toBe(true);
    expect(useNetworkStore.getState()).toMatchObject({ rated: isRated, opponentUserId: 'u1', phase: 'playing' });
  });

  it("counts the duration the server measured, not from the reload", async () => {
    getActiveMatch.mockResolvedValue({ ...snapshot(true), elapsedSeconds: 300 });
    await resumeIfActiveMatchExists();
    expect(matchSeconds(useGameStore.getState(), Date.now())).toBeGreaterThanOrEqual(300);
    expect(matchSeconds(useGameStore.getState(), Date.now())).toBeLessThan(305);
  });
});
