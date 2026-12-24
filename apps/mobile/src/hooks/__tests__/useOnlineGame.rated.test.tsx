import { renderHook, act } from '@testing-library/react-native';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import type { ActiveMatchSnapshot } from '@ultimate-tricki/types';
import type { GameMsg, RoomPlayer } from '../../types/network.types';

let handler: ((m: GameMsg) => void) | null = null;
const sent: GameMsg[] = [];
const mockStart = jest.fn();
const mockGetActive = jest.fn();
jest.mock('../../services/transport/ws.service', () => ({
  wsService: {
    onMessage: (h: (m: GameMsg) => void) => { handler = h; return () => { handler = null; }; },
    onStatus: () => () => undefined,
    connect: jest.fn().mockResolvedValue(undefined),
    joinGroup: jest.fn(),
    send: (m: GameMsg) => { sent.push(m); },
    disconnect: jest.fn(),
  },
}));
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    rooms: { create: jest.fn(), updateStatus: jest.fn().mockResolvedValue(undefined), delete: jest.fn(), deleteAllWaitingForHost: jest.fn() },
    matches: { startOnlineMatch: (p: unknown) => mockStart(p), getActiveMatch: () => mockGetActive(), watchPresence: () => () => undefined, touchOnlineMatch: async () => undefined },
  },
  isSupabaseConfigured: () => true,
  newId: () => `id-${Math.random().toString(16).slice(2)}`,
}));

import { useOnlineGame } from '../useOnlineGame';
import { useNetworkStore } from '../../stores/network.store';
import { useGameStore } from '../../stores/gameStore';
import { useUserStore } from '../../stores/userStore';

const net = () => useNetworkStore.getState();
const tc = { timeControlSeconds: 300, incrementSeconds: 3, unlimited: false };
const hostEntry = (userId?: string): RoomPlayer => ({ playerId: 'h', name: 'Host', side: 'X', ready: false, elo: 0, ping: 0, isHost: true, userId });
const find = (type: GameMsg['type']) => sent.find((m) => m.type === type);

beforeEach(() => {
  sent.length = 0;
  mockStart.mockReset().mockResolvedValue(undefined);
  mockGetActive.mockReset();
  net().reset();
  useGameStore.getState().resetGame();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useOnlineGame rated choice, as host', () => {
  it.each([[true], [false]])('sends rated=%s and stores it with the match', async (rated) => {
    const { result } = await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      result.current.createRoom('Ana', false, 0, TIME_PRESETS.blitz, rated);
      net().setMyUserId('u1');
      handler?.({ type: 'player_joined', name: 'Bea', playerId: 'b', userId: 'u2', appliesIncrement: true });
    });
    await act(async () => { result.current.sendStartGame(); });
    expect(find('room_state')).toMatchObject({ rated });
    expect((find('room_state') as { players: RoomPlayer[] }).players.map((p) => p.userId)).toEqual(['u1', 'u2']);
    expect(find('game_started')).toMatchObject({ rated });
    expect(mockStart).toHaveBeenCalledWith(expect.objectContaining({ isRated: rated }));
    expect(find('match_started')).toMatchObject({ rated });
  });

  it('always rates a public room', async () => {
    const { result } = await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => { result.current.createRoom('Ana', true, 0, TIME_PRESETS.blitz, false); });
    expect(net().rated).toBe(true);
  });
});

describe('useOnlineGame guests', () => {
  it('tells the joiner about a guest host and keeps the userId', async () => {
    const { result } = await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      result.current.createRoom('Ana', false, 0, TIME_PRESETS.blitz, true);
      net().setMyUserId('u1');
      net().setMyIsGuest(true);
      handler?.({ type: 'player_joined', name: 'Bea', playerId: 'b', userId: 'u2', guest: true, appliesIncrement: true });
    });
    expect(net()).toMatchObject({ opponentUserId: 'u2', opponentIsGuest: true });
    expect((find('room_state') as { players: RoomPlayer[] }).players.map((p) => [p.userId, p.guest])).toEqual([['u1', true], ['u2', true]]);
  });

  it.each([[true, true], [false, undefined]])('announces a session with isAnonymous=%s as guest=%s', async (isAnonymous, guest) => {
    useUserStore.setState({ session: { userId: 'u2', isAnonymous } as never });
    const { result } = await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => { result.current.joinRoom('ABC-123', 'Bea'); });
    expect(find('player_joined')).toMatchObject({ userId: 'u2', guest });
    useUserStore.setState({ session: null });
  });

  it.each([
    ['a lobby that could not know about the guest', undefined, false, false, false],
    ['a lobby that showed the guest match as not rated', true, false, false, true],
    ['rated stored although the lobby showed a guest match', true, true, true, true],
  ])('with %s: stored=%s warns=%s and keeps the choice rated=%s', async (_n, guest, stored, warn, rated) => {
    mockGetActive.mockResolvedValue({ id: 'm1', isRated: stored } as ActiveMatchSnapshot);
    const { result } = await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      result.current.joinRoom('ABC-123', 'Bea');
      net().setMyUserId('u2');
      handler?.({ type: 'room_state', players: [{ ...hostEntry('u1'), guest: guest as boolean | undefined }], rated: true });
      handler?.({ type: 'match_started', matchId: 'm1', ...tc, rated: true });
    });
    expect(net()).toMatchObject({ rated, ratedMismatch: warn });
  });
});

describe('useOnlineGame rated choice, as joiner', () => {
  const join = async (userId: string | null) => {
    const { result } = await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => { result.current.joinRoom('ABC-123', 'Bea'); net().setMyUserId(userId); });
  };

  it('shows the host choice and account from room_state', async () => {
    await join('u2');
    await act(async () => { handler?.({ type: 'room_state', players: [hostEntry('u1')], rated: false }); });
    expect(net()).toMatchObject({ rated: false, opponentUserId: 'u1' });
  });

  it.each([[undefined], ['no']])('treats room_state without a boolean (%s) as rated', async (rated) => {
    await join('u2');
    useNetworkStore.setState({ rated: false });
    await act(async () => { handler?.({ type: 'room_state', players: [hostEntry()], rated: rated as unknown as boolean }); });
    expect(net().rated).toBe(true);
  });

  it('warns and keeps the stored value when it differs from the lobby', async () => {
    mockGetActive.mockResolvedValue({ id: 'm1', isRated: true } as ActiveMatchSnapshot);
    await join('u2');
    await act(async () => {
      handler?.({ type: 'room_state', players: [hostEntry('u1')], rated: false });
      handler?.({ type: 'match_started', matchId: 'm1', ...tc, rated: false });
    });
    expect(net()).toMatchObject({ rated: true, ratedMismatch: true });
  });

  it('accepts an older host that sends no field', async () => {
    mockGetActive.mockResolvedValue({ id: 'm1', isRated: true } as ActiveMatchSnapshot);
    await join('u2');
    await act(async () => {
      handler?.({ type: 'room_state', players: [hostEntry('u1')] });
      handler?.({ type: 'game_started', ...tc });
      handler?.({ type: 'match_started', matchId: 'm1', ...tc });
    });
    expect(net()).toMatchObject({ rated: true, ratedMismatch: false });
  });
});
