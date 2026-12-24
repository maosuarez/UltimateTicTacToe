// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { BrokerConnectError } from '@ultimate-tricki/game-core';
import type { GameMsg } from '@/types/network.types';

const ws = vi.hoisted(() => ({
  msg: null as ((m: unknown) => void) | null,
  send: vi.fn(),
  connect: vi.fn(async (_id: string, _group: string) => {}),
  disconnect: vi.fn(),
}));
vi.mock('@/services/transport/ws.service', () => ({
  wsService: {
    connect: ws.connect, send: ws.send, disconnect: ws.disconnect, joinGroup: vi.fn(),
    onMessage: (h: typeof ws.msg) => { ws.msg = h; return () => {}; },
    onStatus: () => () => {},
  },
}));
const rooms = vi.hoisted(() => ({ create: vi.fn(async () => {}), deleteAllWaitingForHost: vi.fn(async () => {}) }));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { rooms: { ...rooms, updateStatus: async () => {} }, matches: { watchPresence: () => () => {}, touchOnlineMatch: async () => undefined } },
  isSupabaseConfigured: () => false,
}));
vi.mock('@/services/audio.service', () => ({ playMatchFound: vi.fn() }));

import { useNetworkStore } from '@/stores/network.store';
import { useGameStore } from '@/stores/gameStore';
import { useOnlineGame, JOIN_REPLY_TIMEOUT_MS } from '../useOnlineGame';

const store = () => useNetworkStore.getState();
const receive = (msg: GameMsg): void => act(() => ws.msg?.(msg));
const flush = async (): Promise<void> => { await act(async () => {}); };

beforeEach(() => {
  vi.clearAllMocks();
  ws.connect.mockImplementation(async () => {});
  store().reset();
  useGameStore.getState().resetGame();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('useOnlineGame connection failures', () => {
  it('stays connecting until the transport answers, then announces the host once', async () => {
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => { result.current.createRoom('Ana'); });
    expect(store().status).toBe('connecting');
    await flush();
    expect(store().failure).toBeNull();
    expect(ws.send).toHaveBeenCalledTimes(1);
    expect(ws.send).toHaveBeenCalledWith(expect.objectContaining({ type: 'host_joined' }));
  });

  it.each(['config', 'broker'] as const)('reports a %s failure instead of staying online', async (reason) => {
    ws.connect.mockRejectedValueOnce(new BrokerConnectError(reason, 'x'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => { result.current.createRoom('Ana'); });
    await flush();
    expect(store().failure).toBe(reason);
    expect(store().status).toBe('error');
    expect(ws.send).not.toHaveBeenCalled();
    expect(ws.disconnect).toHaveBeenCalled();
  });

  it('retries the same room with the same player id, once, without duplicating it', async () => {
    ws.connect.mockRejectedValueOnce(new BrokerConnectError('broker', 'x'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useOnlineGame(() => {}));
    let code = '';
    act(() => { code = result.current.createRoom('Ana', true); });
    await flush();
    const { myPlayerId } = store();
    expect(rooms.create).not.toHaveBeenCalled();

    act(() => { result.current.retryConnection(); result.current.retryConnection(); });
    await flush();
    expect(ws.connect).toHaveBeenCalledTimes(2);
    expect(ws.connect).toHaveBeenLastCalledWith(myPlayerId, code);
    expect(store().roomCode).toBe(code);
    expect(store().myPlayerId).toBe(myPlayerId);
    expect(store().failure).toBeNull();
    expect(store().players).toHaveLength(1);
    expect(rooms.create).toHaveBeenCalledTimes(1);
    expect(ws.send.mock.calls.filter(([m]) => (m as GameMsg).type === 'host_joined')).toHaveLength(1);
  });

  it('does nothing on Retry when nothing failed', async () => {
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => { result.current.createRoom('Ana'); });
    await flush();
    act(() => result.current.retryConnection());
    await flush();
    expect(ws.connect).toHaveBeenCalledTimes(1);
  });

  it('says the room was not found when the host never answers a join, and Retry asks again', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => result.current.joinRoom('ABC-234', 'Bea'));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(store().status).toBe('connected');
    expect(store().failure).toBeNull();

    await act(async () => { await vi.advanceTimersByTimeAsync(JOIN_REPLY_TIMEOUT_MS); });
    expect(store().failure).toBe('no_host');

    act(() => result.current.retryConnection());
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(store().failure).toBeNull();
    expect(ws.connect).toHaveBeenLastCalledWith(store().myPlayerId, 'ABC-234');
    expect(ws.send.mock.calls.filter(([m]) => (m as GameMsg).type === 'player_joined')).toHaveLength(2);
  });

  it('does not report a missing host once the host has answered', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => result.current.joinRoom('ABC-234', 'Bea'));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    receive({ type: 'room_state', players: [{ playerId: 'h', name: 'Host', side: 'X', isHost: true, ready: false, elo: 0, ping: 0 }] });
    await act(async () => { await vi.advanceTimersByTimeAsync(JOIN_REPLY_TIMEOUT_MS * 2); });
    expect(store().failure).toBeNull();
  });

  it('the host keeps one entry for a joiner that announces itself twice', async () => {
    const { result } = renderHook(() => useOnlineGame(() => {}));
    act(() => { result.current.createRoom('Ana'); });
    await flush();
    receive({ type: 'player_joined', name: 'Bea', playerId: 'b1' });
    receive({ type: 'player_joined', name: 'Bea', playerId: 'b1' });
    expect(store().players.map((p) => p.playerId)).toHaveLength(2);
  });
});
