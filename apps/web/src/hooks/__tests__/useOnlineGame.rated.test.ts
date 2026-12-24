import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import type { ActiveMatchSnapshot } from '@ultimate-tricki/types';
import type { GameMsg, RoomPlayer } from '@/types/network.types';

const ws = vi.hoisted(() => ({ msg: null as ((m: unknown) => void) | null, send: vi.fn() }));
const startOnlineMatch = vi.hoisted(() => vi.fn());
const getActiveMatch = vi.hoisted(() => vi.fn());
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
    matches: { startOnlineMatch, getActiveMatch, watchPresence: () => () => {}, touchOnlineMatch: async () => undefined },
  },
  isSupabaseConfigured: () => true,
}));
vi.mock('@/services/audio.service', () => ({ playMatchFound: vi.fn() }));

import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { useOnlineGame } from '../useOnlineGame';

const flush = (): Promise<void> => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
const receive = (msg: GameMsg): void => act(() => ws.msg?.(msg));
const sent = (type: GameMsg['type']): Record<string, unknown> | undefined =>
  ws.send.mock.calls.map(([m]) => m as GameMsg).find((m) => m.type === type) as Record<string, unknown> | undefined;
const net = () => useNetworkStore.getState();
const tc = { timeControlSeconds: 300, incrementSeconds: 3, unlimited: false };
const hostEntry = (userId?: string): RoomPlayer => ({ playerId: 'h', name: 'Host', side: 'X', ready: false, elo: 0, ping: 0, isHost: true, userId });
const stored = (isRated: boolean): ActiveMatchSnapshot => ({ id: 'm1', isRated } as ActiveMatchSnapshot);

async function hostRoom(isPublic: boolean, rated: boolean | undefined, hostUserId: string | null, joinerUserId?: string): Promise<void> {
  const { result } = renderHook(() => useOnlineGame(() => {}));
  act(() => { result.current.createRoom('Mao', isPublic, 0, TIME_PRESETS.blitz, rated); });
  net().setMyUserId(hostUserId);
  receive({ type: 'player_joined', name: 'Ana', playerId: 'a', userId: joinerUserId, appliesIncrement: true });
  await flush();
  if (!isPublic) act(() => { result.current.sendStartGame(); });
  await flush();
}

async function joiner(userId: string | null): Promise<void> {
  const { result } = renderHook(() => useOnlineGame(() => {}));
  act(() => result.current.joinRoom('ABC-DEF', 'Ana'));
  net().setMyUserId(userId);
  await flush();
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  startOnlineMatch.mockReset().mockResolvedValue(undefined);
  getActiveMatch.mockReset();
  ws.send.mockClear();
  net().reset();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('useOnlineGame rated choice, as host', () => {
  it.each([[true], [false]])('sends rated=%s in room_state, game_started and match_started and stores it', async (rated) => {
    await hostRoom(false, rated, 'u1', 'u2');
    expect(sent('room_state')).toMatchObject({ rated });
    expect(sent('game_started')).toMatchObject({ rated });
    expect(startOnlineMatch).toHaveBeenCalledWith(expect.objectContaining({ isRated: rated }));
    expect(sent('match_started')).toMatchObject({ rated });
  });

  it('always rates a public room, whatever the caller passes', async () => {
    await hostRoom(true, false, 'u1', 'u2');
    expect(net().rated).toBe(true);
    expect(startOnlineMatch).toHaveBeenCalledWith(expect.objectContaining({ isRated: true }));
  });

  it('tells the joiner which accounts exist', async () => {
    await hostRoom(false, true, 'u1', 'u2');
    const players = sent('room_state')?.players as RoomPlayer[];
    expect(players.map((p) => p.userId)).toEqual(['u1', 'u2']);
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
    const players = sent('room_state')?.players as RoomPlayer[];
    expect(players.map((p) => [p.userId, p.guest])).toEqual([['u1', true], ['u2', true]]);
  });

  it.each([[true, true], [false, undefined]])('announces a session with isAnonymous=%s as guest=%s, keeping the userId', async (isAnonymous, guest) => {
    useUserStore.setState({ session: { userId: 'u2', isAnonymous } as never });
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => result.current.joinRoom('ABC-DEF', 'Ana'));
    await flush();
    expect(sent('player_joined')).toMatchObject({ userId: 'u2', guest });
    useUserStore.setState({ session: null });
  });

  it.each([[true, true], [undefined, false], ['yes', false]])('reads guest=%s of the host as %s', async (guest, expected) => {
    await joiner('u2');
    receive({ type: 'room_state', players: [{ ...hostEntry('u1'), guest: guest as boolean }], rated: true });
    expect(net().opponentIsGuest).toBe(expected);
  });

  it('shows the stored casual value without a warning when the lobby could not know about the guest', async () => {
    getActiveMatch.mockResolvedValue(stored(false));
    await joiner('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')], rated: true });
    receive({ type: 'match_started', matchId: 'm1', ...tc, rated: true });
    await flush();
    expect(net()).toMatchObject({ rated: false, ratedMismatch: false });
  });

  it('does not warn when the lobby already showed a guest match as not rated and the server stored casual', async () => {
    getActiveMatch.mockResolvedValue(stored(false));
    await joiner('u2');
    receive({ type: 'room_state', players: [{ ...hostEntry('u1'), guest: true }], rated: true });
    receive({ type: 'match_started', matchId: 'm1', ...tc, rated: true });
    await flush();
    expect(net().ratedMismatch).toBe(false);
  });

  it('still warns when the server stored rated although the lobby showed a guest match', async () => {
    getActiveMatch.mockResolvedValue(stored(true));
    await joiner('u2');
    receive({ type: 'room_state', players: [{ ...hostEntry('u1'), guest: true }], rated: true });
    receive({ type: 'match_started', matchId: 'm1', ...tc, rated: true });
    await flush();
    expect(net()).toMatchObject({ rated: true, ratedMismatch: true });
  });
});

describe('useOnlineGame rated choice, as joiner', () => {
  it('shows the host choice and account from room_state', async () => {
    await joiner('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')], rated: false });
    expect(net().rated).toBe(false);
    expect(net().opponentUserId).toBe('u1');
  });

  it.each([[undefined], ['no'], [1]])('treats room_state without a boolean (%s) as rated', async (rated) => {
    await joiner('u2');
    useNetworkStore.setState({ rated: false });
    receive({ type: 'room_state', players: [hostEntry()], rated: rated as unknown as boolean });
    expect(net().rated).toBe(true);
    expect(net().opponentUserId).toBeNull();
  });

  it('keeps the lobby value when the server stored the same', async () => {
    getActiveMatch.mockResolvedValue(stored(false));
    await joiner('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')], rated: false });
    receive({ type: 'match_started', matchId: 'm1', ...tc, rated: false });
    await flush();
    expect(net()).toMatchObject({ rated: false, ratedMismatch: false });
  });

  it('warns and keeps the stored value when it differs from the lobby', async () => {
    getActiveMatch.mockResolvedValue(stored(true));
    await joiner('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')], rated: false });
    receive({ type: 'match_started', matchId: 'm1', ...tc, rated: false });
    await flush();
    expect(net()).toMatchObject({ rated: true, ratedMismatch: true });
  });

  it('warns when the start message contradicts the lobby', async () => {
    await joiner('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')], rated: false });
    receive({ type: 'game_started', ...tc, rated: true });
    expect(net().ratedMismatch).toBe(true);
  });

  it('accepts messages from an older host without the field', async () => {
    getActiveMatch.mockResolvedValue(stored(true));
    await joiner('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')] });
    receive({ type: 'game_started', ...tc });
    receive({ type: 'match_started', matchId: 'm1', ...tc });
    await flush();
    expect(net()).toMatchObject({ rated: true, ratedMismatch: false });
  });

  it('survives a failed check of the stored value', async () => {
    getActiveMatch.mockRejectedValue(new Error('offline'));
    await joiner('u2');
    receive({ type: 'room_state', players: [hostEntry('u1')], rated: false });
    receive({ type: 'match_started', matchId: 'm1', ...tc, rated: false });
    await flush();
    expect(net()).toMatchObject({ rated: false, ratedMismatch: false });
  });
});
