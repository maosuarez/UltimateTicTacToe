// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import type { ActiveMatchSnapshot } from '@ultimate-tricki/types';
import type { GameMsg, RoomPlayer } from '@/types/network.types';

const ws = vi.hoisted(() => ({ msg: null as ((m: unknown) => void) | null, send: vi.fn() }));
const startOnlineMatch = vi.hoisted(() => vi.fn());
const getActiveMatch = vi.hoisted(() => vi.fn());
vi.mock('@/services/transport/ws.service', () => ({
  wsService: {
    connect: async () => {}, joinGroup: () => {}, send: ws.send, disconnect: () => {},
    onMessage: (h: typeof ws.msg) => { ws.msg = h; return () => {}; },
    onStatus: () => () => {},
  },
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    rooms: { create: async () => {}, deleteAllWaitingForHost: async () => {}, updateStatus: async () => {} },
    matches: { startOnlineMatch, getActiveMatch, watchPresence: () => () => {}, touchOnlineMatch: async () => undefined },
  },
}));
vi.mock('@/services/audio.service', () => ({ playMatchFound: vi.fn() }));

import { useNetworkStore } from '@/stores/network.store';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import { useOnlineGame } from '../useOnlineGame';

const flush = (): Promise<void> => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
const receive = (msg: GameMsg): void => act(() => ws.msg?.(msg));
const find = (type: GameMsg['type']): Record<string, unknown> | undefined =>
  ws.send.mock.calls.map(([m]) => m as GameMsg).find((m) => m.type === type) as Record<string, unknown> | undefined;
const net = () => useNetworkStore.getState();
const tc = { timeControlSeconds: 300, incrementSeconds: 3, unlimited: false };
const hostEntry = (userId?: string): RoomPlayer => ({ playerId: 'h', name: 'Host', side: 'X', ready: false, elo: 0, ping: 0, isHost: true, userId });

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  startOnlineMatch.mockReset().mockResolvedValue(undefined);
  getActiveMatch.mockReset();
  ws.send.mockClear();
  net().reset();
  useGameStore.getState().resetGame();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('useOnlineGame rated choice, as host', () => {
  it.each([[true], [false]])('sends rated=%s and stores it with the match', async (rated) => {
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => { result.current.createRoom('Mao', false, 0, TIME_PRESETS.blitz, rated); });
    net().setMyUserId('u1');
    receive({ type: 'player_joined', name: 'Ana', playerId: 'a', userId: 'u2', appliesIncrement: true });
    act(() => { result.current.sendStartGame(); });
    await flush();
    expect(find('room_state')).toMatchObject({ rated });
    expect((find('room_state')?.players as RoomPlayer[]).map((p) => p.userId)).toEqual(['u1', 'u2']);
    expect(find('game_started')).toMatchObject({ rated });
    expect(startOnlineMatch).toHaveBeenCalledWith(expect.objectContaining({ isRated: rated }));
    expect(find('match_started')).toMatchObject({ rated });
  });

  it('always rates a public room', () => {
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => { result.current.createRoom('Mao', true, 0, TIME_PRESETS.blitz, false); });
    expect(net().rated).toBe(true);
  });
});

describe('useOnlineGame guests', () => {
  it('tells the joiner about a guest host and keeps the userId', async () => {
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => { result.current.createRoom('Mao', false, 0, TIME_PRESETS.blitz, true); });
    net().setMyUserId('u1');
    net().setMyIsGuest(true);
    receive({ type: 'player_joined', name: 'Ana', playerId: 'a', userId: 'u2', guest: true, appliesIncrement: true });
    await flush();
    expect(net()).toMatchObject({ opponentUserId: 'u2', opponentIsGuest: true });
    expect((find('room_state')?.players as RoomPlayer[]).map((p) => [p.userId, p.guest])).toEqual([['u1', true], ['u2', true]]);
  });

  it.each([[true, true], [false, undefined]])('announces a session with isAnonymous=%s as guest=%s', async (isAnonymous, guest) => {
    useUserStore.setState({ session: { userId: 'u2', isAnonymous } as never });
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => result.current.joinRoom('ABC-DEF', 'Ana'));
    await flush();
    expect(find('player_joined')).toMatchObject({ userId: 'u2', guest });
    useUserStore.setState({ session: null });
  });

  it.each([[true, true], [undefined, false], ['yes', false]])('reads guest=%s of the host as %s', (guest, expected) => {
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => result.current.joinRoom('ABC-DEF', 'Ana'));
    receive({ type: 'room_state', players: [{ ...hostEntry('u1'), guest: guest as boolean }], rated: true });
    expect(net().opponentIsGuest).toBe(expected);
  });

  it.each([
    ['a lobby that could not know about the guest', undefined, false, false, false],
    ['a lobby that showed the guest match as not rated', true, false, false, true],
    ['rated stored although the lobby showed a guest match', true, true, true, true],
  ])('with %s: stored=%s warns=%s and keeps the choice rated=%s', async (_n, guest, stored, warn, rated) => {
    getActiveMatch.mockResolvedValue({ id: 'm1', isRated: stored } as ActiveMatchSnapshot);
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => result.current.joinRoom('ABC-DEF', 'Ana'));
    net().setMyUserId('u2');
    receive({ type: 'room_state', players: [{ ...hostEntry('u1'), guest: guest as boolean | undefined }], rated: true });
    receive({ type: 'match_started', matchId: 'm1', ...tc, rated: true });
    await flush();
    expect(net()).toMatchObject({ rated, ratedMismatch: warn });
  });
});

describe('useOnlineGame rated choice, as joiner', () => {
  const join = async (userId: string | null): Promise<void> => {
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => result.current.joinRoom('ABC-DEF', 'Ana'));
    net().setMyUserId(userId);
    await flush();
  };

  it('shows the host choice and account from room_state', async () => {
    await join('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')], rated: false });
    expect(net()).toMatchObject({ rated: false, opponentUserId: 'u1' });
  });

  it.each([[undefined], ['no']])('treats room_state without a boolean (%s) as rated', async (rated) => {
    await join('u2');
    useNetworkStore.setState({ rated: false });
    receive({ type: 'room_state', players: [hostEntry()], rated: rated as unknown as boolean });
    expect(net().rated).toBe(true);
  });

  it('warns and keeps the stored value when it differs from the lobby', async () => {
    getActiveMatch.mockResolvedValue({ id: 'm1', isRated: true } as ActiveMatchSnapshot);
    await join('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')], rated: false });
    receive({ type: 'match_started', matchId: 'm1', ...tc, rated: false });
    await flush();
    expect(net()).toMatchObject({ rated: true, ratedMismatch: true });
  });

  it('accepts an older host that sends no field', async () => {
    getActiveMatch.mockResolvedValue({ id: 'm1', isRated: true } as ActiveMatchSnapshot);
    await join('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')] });
    receive({ type: 'game_started', ...tc });
    receive({ type: 'match_started', matchId: 'm1', ...tc });
    await flush();
    expect(net()).toMatchObject({ rated: true, ratedMismatch: false });
  });
});
