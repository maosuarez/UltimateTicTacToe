import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { TIME_PRESETS, UNLIMITED, timed } from '@ultimate-tricki/game-core';
import type { TimeControl } from '@ultimate-tricki/types';
import type { GameMsg } from '@/types/network.types';

const ws = vi.hoisted(() => ({ msg: null as ((m: unknown) => void) | null, send: vi.fn() }));
const startOnlineMatch = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/services/transport/ws.service', () => ({
  WsConnectError: class extends Error {},
  wsService: {
    connect: async () => {}, joinGroup: () => {}, send: ws.send, disconnect: () => {},
    onMessage: (h: typeof ws.msg) => { ws.msg = h; return () => {}; },
    onStatus: () => () => {},
  },
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    rooms: { create: async () => {}, deleteAllWaitingForHost: async () => {}, updateStatus: async () => {} },
    matches: { startOnlineMatch, watchPresence: () => () => {}, touchOnlineMatch: async () => undefined },
  },
  isSupabaseConfigured: () => true,
}));

vi.mock('@/services/audio.service', () => ({ playMatchFound: vi.fn() }));

import { playMatchFound } from '@/services/audio.service';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useOnlineGame } from '../useOnlineGame';

const flush = (): Promise<void> => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
const receive = (msg: GameMsg): void => act(() => ws.msg?.(msg));
const sent = (type: GameMsg['type']): unknown => ws.send.mock.calls.map(([m]) => m as GameMsg).find((m) => m.type === type);
const playing = (): TimeControl => useGameStore.getState().timeControl;

async function host(timeControl: TimeControl, joiner: Partial<Extract<GameMsg, { type: 'player_joined' }>>, hostUserId: string | null = null): Promise<void> {
  const { result } = renderHook(() => useOnlineGame(() => {}));
  act(() => { result.current.createRoom('Mao', true, 0, timeControl); });
  useNetworkStore.getState().setMyUserId(hostUserId);
  receive({ type: 'player_joined', name: 'Ana', playerId: 'a', ...joiner });
  await flush();
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  startOnlineMatch.mockReset().mockResolvedValue(undefined);
  ws.send.mockClear();
  vi.mocked(playMatchFound).mockClear();
  useNetworkStore.getState().reset();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('useOnlineGame time control', () => {
  it('announces the increment in a relayed match when the joiner knows it', async () => {
    await host(timed(420, 4), { appliesIncrement: true });
    expect(sent('game_started')).toEqual({ type: 'game_started', timeControlSeconds: 420, incrementSeconds: 4, unlimited: false, rated: true });
    expect(playing()).toEqual(timed(420, 4));
    expect(startOnlineMatch).not.toHaveBeenCalled();
  });

  it('plays a relayed match without increment against an older joiner', async () => {
    await host(TIME_PRESETS.blitz, {});
    expect(sent('game_started')).toMatchObject({ timeControlSeconds: 300, incrementSeconds: 0 });
    expect(playing()).toEqual(timed(300));
  });

  it('keeps the increment against an older joiner when the server runs the clocks', async () => {
    await host(TIME_PRESETS.blitz, { userId: 'u2' }, 'u1');
    expect(startOnlineMatch).toHaveBeenCalledWith(expect.objectContaining({ timeControl: TIME_PRESETS.blitz }));
    expect(sent('match_started')).toMatchObject({ timeControlSeconds: 300, incrementSeconds: 3 });
    expect(playing()).toEqual(TIME_PRESETS.blitz);
  });

  it('drops it when that match could not be registered', async () => {
    startOnlineMatch.mockRejectedValue(new Error('offline'));
    await host(TIME_PRESETS.blitz, { userId: 'u2' }, 'u1');
    expect(playing()).toEqual(timed(300));
  });

  it.each<[string, Extract<GameMsg, { type: 'game_started' }>, TimeControl]>([
    ['an older host', { type: 'game_started', timeControlSeconds: 300 }, timed(300)],
    ['an older host without limit', { type: 'game_started', timeControlSeconds: 9999 }, UNLIMITED],
    ['a current host', { type: 'game_started', timeControlSeconds: 420, incrementSeconds: 4, unlimited: false }, timed(420, 4)],
  ])('as joiner, plays what %s sends', async (_name, msg, expected) => {
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => result.current.joinRoom('ABC-DEF', 'Mao'));
    await flush();
    expect(sent('player_joined')).toMatchObject({ appliesIncrement: true });
    receive(msg);
    expect(playing()).toEqual(expected);
    expect(playMatchFound).toHaveBeenCalledTimes(1);
  });
});
