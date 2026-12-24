// One account on two devices: which one plays, and that it never plays against itself.
import { act, renderHook } from '@testing-library/react-native';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import type { ActiveMatchSnapshot } from '@ultimate-tricki/types';
import type { GameMsg } from '../../types/network.types';

const mockWs = { msg: null as ((m: GameMsg) => void) | null, status: null as ((s: string) => void) | null, send: jest.fn(), disconnect: jest.fn(), connect: jest.fn(async () => undefined) };
const mockStart = jest.fn();
const mockLive = jest.fn();
jest.mock('../../services/transport/ws.service', () => ({
  WsConnectError: class extends Error {},
  wsService: {
    connect: (...a: []) => mockWs.connect(...a), joinGroup: () => undefined,
    send: (m: unknown) => mockWs.send(m), disconnect: (flush: boolean) => mockWs.disconnect(flush),
    onMessage: (h: (m: GameMsg) => void) => { mockWs.msg = h; return () => undefined; },
    onStatus: (h: (s: string) => void) => { mockWs.status = h; return () => undefined; },
  },
}));
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    rooms: { create: async () => undefined, deleteAllWaitingForHost: async () => undefined, updateStatus: async () => undefined, delete: async () => undefined },
    matches: { startOnlineMatch: (p: unknown) => mockStart(p), getActiveMatch: () => mockLive(), watchPresence: () => () => undefined, touchOnlineMatch: async () => undefined },
  },
  isSupabaseConfigured: () => true,
  newId: () => `id-${Math.random()}`,
}));
const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: {
  getItem: async (k: string) => mockStore.get(k) ?? null, setItem: async (k: string, v: string) => { mockStore.set(k, v); }, removeItem: async (k: string) => { mockStore.delete(k); },
} }));

import { useGameStore } from '../../stores/gameStore';
import { useLiveMatchStore } from '../../stores/liveMatch.store';
import { useNetworkStore } from '../../stores/network.store';
import { useUserStore } from '../../stores/userStore';
import { continueActiveMatch } from '../useResumeActiveMatch';
import { useOnlineGame } from '../useOnlineGame';

const match: ActiveMatchSnapshot = {
  id: 'm1', playerXId: 'me', playerOId: 'them', playerXName: 'Mao', playerOName: 'Ana', currentTurn: 'O',
  timeRemainingX: 200, timeRemainingO: 250, lastTurnStartedAt: '2026-12-24T00:00:00Z', turnElapsedSeconds: 10, elapsedSeconds: 60,
  timeControl: TIME_PRESETS.blitz, isRated: true, moveCount: 1, moves: [{ moveNumber: 1, player: 'X', sb: 4, cell: 0 }],
};
const net = () => useNetworkStore.getState();
const live = () => useLiveMatchStore.getState();
const receive = (msg: GameMsg): Promise<void> => act(async () => { mockWs.msg?.(msg); });
const sent = (type: GameMsg['type']): GameMsg[] => mockWs.send.mock.calls.map(([m]) => m as GameMsg).filter((m) => m.type === type);
const moved = jest.fn();

async function host(): Promise<ReturnType<typeof useOnlineGame>> {
  const { result } = await renderHook(() => useOnlineGame(() => undefined, () => moved('home')));
  await act(async () => { result.current.createRoom('Mao', false, 0, TIME_PRESETS.blitz, true); });
  return result.current;
}
async function join(): Promise<void> {
  const { result } = await renderHook(() => useOnlineGame(() => undefined, () => moved('home')));
  await act(async () => { result.current.joinRoom('ABC-DEF', 'Mao'); });
}

beforeEach(() => {
  jest.useRealTimers();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockWs.send.mockReset(); mockWs.disconnect.mockReset(); moved.mockReset();
  mockStart.mockReset().mockResolvedValue(undefined);
  mockLive.mockReset().mockResolvedValue(null);
  net().reset();
  useGameStore.getState().resetGame();
  live().setElsewhere(null);
  useUserStore.setState({ session: { userId: 'me', isAnonymous: false } as never });
});

describe('playing against oneself', () => {
  it('the host refuses its own account, and the room stays open for somebody else', async () => {
    await host();
    await receive({ type: 'player_joined', playerId: 'p2', name: 'Mao', userId: 'me' });
    expect(sent('room_refused')).toEqual([{ type: 'room_refused', reason: 'self', playerId: 'p2' }]);
    expect(net()).toMatchObject({ failure: null, players: [{ name: 'Mao' }] });
    await receive({ type: 'player_joined', playerId: 'p3', name: 'Ana', userId: 'them' });
    expect(net().players).toHaveLength(2);
  });

  it('the joiner is told, also by a host of an older version', async () => {
    await join();
    await receive({ type: 'room_refused', reason: 'self', playerId: 'somebody else' });
    expect(net().failure).toBeNull();
    await receive({ type: 'room_refused', reason: 'self', playerId: net().myPlayerId });
    expect(net().failure).toBe('self');

    await join();
    expect(net().failure).toBeNull();
    await receive({ type: 'room_state', rated: true, players: [{ playerId: 'h', name: 'Mao', side: 'X', ready: false, elo: 0, ping: 0, isHost: true, userId: 'me' }] });
    expect(net().failure).toBe('self');
  });
});

describe('one match at a time', () => {
  it('does not play a match the server refused, and says so to both', async () => {
    jest.useFakeTimers();
    mockStart.mockRejectedValue({ message: 'ALREADY_ACTIVE' });
    const room = await host();
    await receive({ type: 'player_joined', playerId: 'p2', name: 'Ana', userId: 'them' });
    await act(async () => { room.sendStartGame(); });
    expect(net().phase).toBe('playing');
    await act(async () => { await jest.advanceTimersByTimeAsync(3000); });
    expect(sent('room_refused')).toEqual([{ type: 'room_refused', reason: 'busy' }]);
    expect(net()).toMatchObject({ failure: 'busy', phase: 'lobby' });
    expect(useGameStore.getState().isActive).toBe(false);
  });

  it('knows of a match on another device, and starts nothing meanwhile', async () => {
    expect(await live().blockNewMatch()).toBe(false);
    mockLive.mockResolvedValue(match);
    expect(await live().blockNewMatch()).toBe(true);
    expect(live()).toMatchObject({ asking: true, elsewhere: { id: 'm1' } });
    expect(live().isBlocked()).toBe(true);
    // Without an answer the last one stands.
    mockLive.mockRejectedValue(new Error('offline'));
    await live().refresh();
    expect(live().elsewhere).not.toBeNull();
    mockLive.mockResolvedValue(null);
    expect(await live().blockNewMatch()).toBe(false);
  });
});

describe('moving a match between devices', () => {
  it('continues with the board, the clock and the side it had, and tells the other device', async () => {
    mockLive.mockResolvedValue(match);
    await act(async () => { expect(await continueActiveMatch(() => undefined)).toBe(true); });
    expect(net()).toMatchObject({ activeMatchId: 'm1', mySide: 'X', phase: 'playing', opponentUserId: 'them', rated: true });
    expect(useGameStore.getState().game).toMatchObject({ turn: 'O', activeSb: 0 });
    expect(useGameStore.getState().timeO).toBeLessThanOrEqual(240);
    expect(mockWs.connect).toHaveBeenLastCalledWith(net().myPlayerId, 'm1');
    expect(sent('session')).toMatchObject([{ userId: 'me', takeover: true }]);
    expect(live().elsewhere).toBeNull();
  });

  it('leaves the match when it is taken elsewhere, without resigning, and offers it back', async () => {
    mockLive.mockResolvedValue(match);
    await renderHook(() => useOnlineGame(() => undefined, () => moved('home')));
    await act(async () => { await continueActiveMatch(() => undefined); });
    mockWs.send.mockReset();
    // The rival has nothing to say about it.
    await receive({ type: 'session', userId: 'them', since: Date.now() + 9999, takeover: true });
    expect(net().activeMatchId).toBe('m1');
    await receive({ type: 'session', userId: 'me', since: 1, takeover: true });
    expect(net()).toMatchObject({ activeMatchId: null, phase: 'lobby' });
    expect(useGameStore.getState()).toMatchObject({ isActive: false, gameWinner: null });
    expect(mockWs.disconnect).toHaveBeenCalled();
    expect(mockWs.send).not.toHaveBeenCalled();
    expect(moved).toHaveBeenLastCalledWith('home');
    expect(live().elsewhere?.id).toBe('m1');
    expect(await live().wasHere('m1')).toBe(false);
  });

  it('a device that wakes up says since when it plays, and the current one answers', async () => {
    mockLive.mockResolvedValue(match);
    await renderHook(() => useOnlineGame(() => undefined, () => moved('home')));
    await act(async () => { await continueActiveMatch(() => undefined); });
    mockWs.send.mockReset();
    await act(async () => { mockWs.status?.('connected'); });
    expect(sent('session')).toEqual([{ type: 'session', userId: 'me', since: net().playingSince }]);
    await receive({ type: 'session', userId: 'me', since: 1 });
    expect(sent('session')).toHaveLength(2);
    expect(net().activeMatchId).toBe('m1');
  });
});
