import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { GameMsg } from '@/types/network.types';

const ws = vi.hoisted(() => ({
  msg: null as ((m: unknown) => void) | null,
  status: null as ((s: string) => void) | null,
  connect: vi.fn(), joinGroup: vi.fn(), send: vi.fn(), disconnect: vi.fn(),
}));
const rooms = vi.hoisted(() => ({ create: vi.fn(), deleteAllWaitingForHost: vi.fn(), updateStatus: vi.fn(async () => {}), delete: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/services/transport/ws.service', () => {
  class WsConnectError extends Error {
    constructor(readonly reason: string) { super(reason); }
  }
  return {
    WsConnectError,
    wsService: {
      connect: ws.connect, joinGroup: ws.joinGroup, send: ws.send, disconnect: ws.disconnect,
      onMessage: (h: typeof ws.msg) => { ws.msg = h; return () => {}; },
      onStatus: (h: typeof ws.status) => { ws.status = h; return () => {}; },
    },
  };
});
vi.mock('@/services/supabase.service', () => ({ supabaseService: { rooms }, isSupabaseConfigured: () => true }));

import { WsConnectError } from '@/services/transport/ws.service';
import { useNetworkStore } from '@/stores/network.store';
import { JOIN_REPLY_TIMEOUT_MS, useOnlineGame } from '../useOnlineGame';

const state = useNetworkStore.getState;
const flush = (): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(0); });
const wait = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const receive = (msg: GameMsg): void => act(() => ws.msg?.(msg));
const host = { playerId: 'h', name: 'Host', side: 'X' as const, isHost: true, ready: false, elo: 0, ping: 0 };

function setup(): ReturnType<typeof renderHook<ReturnType<typeof useOnlineGame>, unknown>> {
  return renderHook(() => useOnlineGame(() => {}));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  ws.connect.mockResolvedValue(undefined);
  rooms.create.mockResolvedValue(undefined);
  state().reset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('useOnlineGame connection', () => {
  it.each(['config', 'broker'] as const)('stores the %s failure for hosts and joiners', async (reason) => {
    ws.connect.mockRejectedValue(new WsConnectError(reason, ''));
    const { result } = setup();
    result.current.createRoom('Mao');
    await flush();
    expect(state()).toMatchObject({ status: 'error', failure: reason });
    expect(rooms.create).not.toHaveBeenCalled();

    result.current.joinRoom('ABC-DEF', 'Mao');
    await flush();
    expect(state()).toMatchObject({ status: 'error', failure: reason });
  });

  it('retries with the same room and player id, without duplicated players', async () => {
    ws.connect.mockRejectedValueOnce(new WsConnectError('broker', ''));
    const { result } = setup();
    const code = result.current.createRoom('Mao', true);
    await flush();
    const playerId = state().myPlayerId;

    result.current.retryConnection();
    result.current.retryConnection();
    expect(state()).toMatchObject({ status: 'connecting', failure: null });
    await flush();

    expect(ws.connect).toHaveBeenCalledTimes(2);
    expect(ws.connect).toHaveBeenLastCalledWith(playerId, code);
    expect(state()).toMatchObject({ status: 'connected', roomCode: code, myPlayerId: playerId });
    expect(state().players).toHaveLength(1);
    expect(rooms.create).toHaveBeenCalledWith(expect.objectContaining({ code }));
  });

  it('does not duplicate a joiner who announces twice', async () => {
    const { result } = setup();
    result.current.createRoom('Mao');
    await flush();
    receive({ type: 'player_joined', name: 'Ana', playerId: 'a' });
    receive({ type: 'player_joined', name: 'Ana', playerId: 'a' });
    expect(state().players.map((p) => p.name)).toEqual(['Mao', 'Ana']);
  });

  it('keeps the room usable when the public listing fails', async () => {
    rooms.create.mockRejectedValue(new Error('rls'));
    const { result } = setup();
    result.current.createRoom('Mao', true);
    await flush();
    expect(state()).toMatchObject({ status: 'connected', failure: null, listingFailed: true });
  });

  it('does not list a room the host already left', async () => {
    let connected: () => void = () => {};
    ws.connect.mockReturnValue(new Promise<void>((r) => { connected = r; }));
    const { result } = setup();
    result.current.createRoom('Mao', true);
    result.current.reset();
    connected();
    await flush();
    expect(rooms.create).not.toHaveBeenCalled();
    expect(state().status).toBe('idle');
  });
});

describe('useOnlineGame unanswered join', () => {
  async function join(): Promise<ReturnType<typeof setup>> {
    const hook = setup();
    hook.result.current.joinRoom('ABC-DEF', 'Mao');
    await flush();
    return hook;
  }

  it('reports no_host after 10 seconds, and recovers on retry', async () => {
    const { result } = await join();
    await wait(JOIN_REPLY_TIMEOUT_MS - 1);
    expect(state().failure).toBeNull();
    await wait(1);
    expect(state().failure).toBe('no_host');

    act(() => result.current.retryConnection());
    await flush();
    expect(ws.send).toHaveBeenCalledTimes(2);
    receive({ type: 'room_state', players: [host] });
    await wait(JOIN_REPLY_TIMEOUT_MS);
    expect(state()).toMatchObject({ failure: null, status: 'connected', players: [host] });
  });

  it('a late room_state also clears the failure', async () => {
    await join();
    await wait(JOIN_REPLY_TIMEOUT_MS);
    receive({ type: 'room_state', players: [host] });
    expect(state().failure).toBeNull();
  });

  it.each<[string, GameMsg]>([
    ['room_state', { type: 'room_state', players: [host] }],
    ['game_started', { type: 'game_started', timeControlSeconds: 300 }],
  ])('is cancelled by %s', async (_name, msg) => {
    await join();
    receive(msg);
    await wait(JOIN_REPLY_TIMEOUT_MS);
    expect(state().failure).toBeNull();
  });

  it('is cleared on leave, and survives the change of page', async () => {
    const first = await join();
    first.unmount();
    await wait(JOIN_REPLY_TIMEOUT_MS);
    expect(state().failure).toBeNull();

    const second = setup();
    await wait(JOIN_REPLY_TIMEOUT_MS);
    expect(state().failure).toBe('no_host');

    act(() => { second.result.current.reset(); });
    await wait(JOIN_REPLY_TIMEOUT_MS);
    expect(state()).toMatchObject({ failure: null, roomCode: null });
  });
});
