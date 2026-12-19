// Room connection failures: the same states and time limits as the web lobby.
import { renderHook, act } from '@testing-library/react-native';
import type { GameMsg } from '../../types/network.types';

const mockWs = {
  msg: null as ((m: GameMsg) => void) | null,
  connect: jest.fn(), joinGroup: jest.fn(), send: jest.fn(), disconnect: jest.fn(),
};
const mockRooms = { create: jest.fn(), deleteAllWaitingForHost: jest.fn(), updateStatus: jest.fn(), delete: jest.fn() };

jest.mock('../../services/transport/ws.service', () => {
  class WsConnectError extends Error {
    reason: string;
    constructor(reason: string) { super(reason); this.reason = reason; }
  }
  return {
    WsConnectError,
    wsService: {
      connect: (...a: unknown[]) => mockWs.connect(...a), joinGroup: (...a: unknown[]) => mockWs.joinGroup(...a),
      send: (...a: unknown[]) => mockWs.send(...a), disconnect: () => mockWs.disconnect(),
      onMessage: (h: (m: GameMsg) => void) => { mockWs.msg = h; return () => undefined; },
      onStatus: () => () => undefined,
    },
  };
});
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { rooms: {
    create: (...a: unknown[]) => mockRooms.create(...a), deleteAllWaitingForHost: (...a: unknown[]) => mockRooms.deleteAllWaitingForHost(...a),
    updateStatus: (...a: unknown[]) => mockRooms.updateStatus(...a), delete: (...a: unknown[]) => mockRooms.delete(...a),
  }, matches: {} },
  isSupabaseConfigured: () => true,
  newId: () => `id-${Math.random().toString(16).slice(2)}`,
}));

import { WsConnectError } from '../../services/transport/ws.service';
import { useNetworkStore } from '../../stores/network.store';
import { useUserStore } from '../../stores/userStore';
import { JOIN_REPLY_TIMEOUT_MS, useOnlineGame } from '../useOnlineGame';

const state = useNetworkStore.getState;
const flush = (): Promise<void> => act(async () => { await jest.advanceTimersByTimeAsync(0); });
const wait = (ms: number): Promise<void> => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const receive = async (msg: GameMsg): Promise<void> => { await act(async () => { mockWs.msg?.(msg); }); };
const host = { playerId: 'h', name: 'Host', side: 'X' as const, isHost: true, ready: false, elo: 0, ping: 0 };
const fail = (reason: 'config' | 'broker'): Error => new (WsConnectError as unknown as new (r: string) => Error)(reason);

// Rendered with real timers (the async render helper waits on them); the clock is faked afterwards.
async function setup(): Promise<{ result: { current: ReturnType<typeof useOnlineGame> } }> {
  const hook = await renderHook(() => useOnlineGame(() => undefined));
  jest.useFakeTimers();
  return hook;
}

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  [mockWs.connect, mockWs.joinGroup, mockWs.send, mockWs.disconnect].forEach((f) => f.mockReset());
  Object.values(mockRooms).forEach((f) => f.mockReset());
  mockWs.connect.mockResolvedValue(undefined);
  mockRooms.create.mockResolvedValue(undefined);
  mockRooms.deleteAllWaitingForHost.mockResolvedValue(undefined);
  mockRooms.updateStatus.mockResolvedValue(undefined);
  useUserStore.setState({ session: null });
  state().reset();
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('useOnlineGame connection', () => {
  it.each(['config', 'broker'] as const)('stores the %s failure for hosts and joiners', async (reason) => {
    mockWs.connect.mockRejectedValue(fail(reason));
    const { result } = await setup();
    result.current.createRoom('Mao');
    await flush();
    expect(state()).toMatchObject({ status: 'error', failure: reason });
    expect(mockRooms.create).not.toHaveBeenCalled();
    expect(mockWs.disconnect).toHaveBeenCalled();

    result.current.joinRoom('ABC-DEF', 'Mao');
    await flush();
    expect(state()).toMatchObject({ status: 'error', failure: reason });
  });

  it('retries with the same room, player id and choices, without a second connection or duplicated players', async () => {
    mockWs.connect.mockRejectedValueOnce(fail('broker'));
    const { result } = await setup();
    const code = result.current.createRoom('Mao', true, 0, undefined, false);
    await flush();
    const { myPlayerId, rated, isPublic } = state();

    let connected: () => void = () => undefined;
    mockWs.connect.mockReturnValueOnce(new Promise<void>((r) => { connected = r; }));
    await act(async () => { result.current.retryConnection(); result.current.retryConnection(); });
    expect(state()).toMatchObject({ status: 'connecting', failure: null });
    expect(mockWs.connect).toHaveBeenCalledTimes(2);
    connected();
    await flush();

    expect(mockWs.connect).toHaveBeenCalledTimes(2);
    expect(mockWs.connect).toHaveBeenLastCalledWith(myPlayerId, code);
    expect(state()).toMatchObject({ status: 'connected', roomCode: code, myPlayerId, rated, isPublic });
    expect(state().players).toHaveLength(1);
    expect(mockRooms.create).toHaveBeenCalledWith(expect.objectContaining({ code }));
    expect(mockWs.send).toHaveBeenCalledTimes(1);
  });

  it('retry does nothing when there is no failure', async () => {
    const { result } = await setup();
    result.current.createRoom('Mao');
    await flush();
    await act(async () => { result.current.retryConnection(); });
    expect(mockWs.connect).toHaveBeenCalledTimes(1);
  });

  it('an answer that arrives after the player left is ignored', async () => {
    let connected: () => void = () => undefined;
    mockWs.connect.mockReturnValue(new Promise<void>((r) => { connected = r; }));
    const { result } = await setup();
    result.current.createRoom('Mao', true);
    await act(async () => { result.current.reset(); });
    connected();
    await flush();
    expect(mockRooms.create).not.toHaveBeenCalled();
    expect(mockWs.send).not.toHaveBeenCalled();
    expect(state().status).toBe('idle');
  });

  it('a failure that arrives after the player left does not open a failed lobby', async () => {
    let refuse: (e: unknown) => void = () => undefined;
    mockWs.connect.mockReturnValue(new Promise<void>((_, r) => { refuse = r; }));
    const { result } = await setup();
    result.current.joinRoom('ABC-DEF', 'Mao');
    await act(async () => { result.current.reset(); });
    refuse(fail('broker'));
    await flush();
    expect(state()).toMatchObject({ failure: null, roomCode: null });
  });

  it('keeps the room usable when the public listing fails', async () => {
    mockRooms.create.mockRejectedValue(new Error('rls'));
    const { result } = await setup();
    result.current.createRoom('Mao', true);
    await flush();
    expect(state()).toMatchObject({ status: 'connected', failure: null, listingFailed: true });
  });

  it('does not duplicate a joiner who announces twice', async () => {
    const { result } = await setup();
    result.current.createRoom('Mao');
    await flush();
    await receive({ type: 'player_joined', name: 'Ana', playerId: 'a' });
    await receive({ type: 'player_joined', name: 'Ana', playerId: 'a' });
    expect(state().players.map((p) => p.name)).toEqual(['Mao', 'Ana']);
  });
});

describe('useOnlineGame unanswered join', () => {
  async function join(): Promise<Awaited<ReturnType<typeof setup>>> {
    const hook = await setup();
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

    await act(async () => { result.current.retryConnection(); });
    await flush();
    expect(mockWs.send).toHaveBeenCalledTimes(2);
    await receive({ type: 'room_state', players: [host] });
    await wait(JOIN_REPLY_TIMEOUT_MS);
    expect(state()).toMatchObject({ failure: null, status: 'connected', players: [host] });
  });

  it('a late room_state also clears the failure', async () => {
    await join();
    await wait(JOIN_REPLY_TIMEOUT_MS);
    await receive({ type: 'room_state', players: [host] });
    expect(state().failure).toBeNull();
  });

  it.each<[string, GameMsg]>([
    ['room_state', { type: 'room_state', players: [host] }],
    ['game_started', { type: 'game_started', timeControlSeconds: 300 }],
  ])('is cancelled by %s', async (_name, msg) => {
    await join();
    await receive(msg);
    await wait(JOIN_REPLY_TIMEOUT_MS);
    expect(state().failure).toBeNull();
  });

  it('a host waiting alone never times out', async () => {
    const { result } = await setup();
    result.current.createRoom('Mao');
    await flush();
    await wait(JOIN_REPLY_TIMEOUT_MS * 6);
    expect(state()).toMatchObject({ failure: null, status: 'connected' });
  });

  it('is cleared on leave', async () => {
    const { result } = await join();
    await act(async () => { result.current.reset(); });
    await wait(JOIN_REPLY_TIMEOUT_MS);
    expect(state()).toMatchObject({ failure: null, roomCode: null });
  });
});
