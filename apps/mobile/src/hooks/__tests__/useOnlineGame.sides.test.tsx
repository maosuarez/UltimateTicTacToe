import { act, renderHook } from '@testing-library/react-native';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import type { GameMsg } from '../../types/network.types';

const mockWs = { msg: null as ((m: GameMsg) => void) | null, send: jest.fn(), disconnect: jest.fn() };
const mockStart = jest.fn();
const mockSubmit = jest.fn();
jest.mock('../../services/transport/ws.service', () => ({
  WsConnectError: class extends Error {},
  wsService: {
    connect: async () => undefined, joinGroup: () => undefined,
    send: (m: unknown) => mockWs.send(m), disconnect: (flush: boolean) => mockWs.disconnect(flush),
    onMessage: (h: (m: GameMsg) => void) => { mockWs.msg = h; return () => undefined; },
    onStatus: () => () => undefined,
  },
}));
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    rooms: { create: async () => undefined, deleteAllWaitingForHost: async () => undefined, updateStatus: async () => undefined, delete: async () => undefined },
    matches: { submitOnlineMove: (...a: unknown[]) => mockSubmit(...a), startOnlineMatch: (p: unknown) => mockStart(p), getActiveMatch: async () => null, watchPresence: () => () => undefined, touchOnlineMatch: async () => undefined },
  },
  isSupabaseConfigured: () => true,
  newId: () => `id-${Math.random()}`,
}));

import { useGameStore } from '../../stores/gameStore';
import { useNetworkStore } from '../../stores/network.store';
import { useOpeningStore } from '../../stores/opening.store';
import { useOnlineGame } from '../useOnlineGame';

const ws = mockWs;
const startOnlineMatch = mockStart;
const submitOnlineMove = mockSubmit;

const flush = (): Promise<void> => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
const receive = (msg: GameMsg): Promise<void> => act(async () => { ws.msg?.(msg); });
const sent = (type: GameMsg['type']): GameMsg[] => ws.send.mock.calls.map(([m]) => m as GameMsg).filter((m) => m.type === type);
const net = () => useNetworkStore.getState();
const game = () => useGameStore.getState();
const wire = { timeControlSeconds: 300, incrementSeconds: 3, unlimited: false };

type Hook = ReturnType<typeof useOnlineGame>;

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  ws.send.mockReset();
  ws.disconnect.mockReset();
  startOnlineMatch.mockReset().mockResolvedValue(undefined);
  submitOnlineMove.mockReset().mockResolvedValue({ ok: true, moveCount: 1, nextTurn: 'O', timeRemainingX: 300, timeRemainingO: 300, gameOver: false });
  net().reset();
  game().resetGame();
});

const rivalAt = (openingBalance?: number) => ({ type: 'player_joined' as const, playerId: 'r', name: 'Ana', userId: 'them', appliesIncrement: true, openingBalance });
const sidesSent = () => (sent('room_state').at(-1) as Extract<GameMsg, { type: 'room_state' }>).players.map((p) => p.side);

async function open(as: 'host' | 'joiner'): Promise<{ current: Hook }> {
  const { result } = await renderHook(() => useOnlineGame(() => undefined));
  await act(async () => { if (as === 'host') result.current.createRoom('Mao', false, 0, TIME_PRESETS.blitz, true); else result.current.joinRoom('ABC-DEF', 'Mao'); });
  net().setMyUserId('me');
  return result;
}

describe('who moves first online', () => {
  it('the host learns their side when the rival joins, and tells them', async () => {
    useOpeningStore.setState({ online: 3 });
    const hook = await open('host');
    expect(net().mySide).toBeNull();
    await receive(rivalAt(-3));
    expect(net().mySide).toBe('O');
    expect(sidesSent()).toEqual(['O', 'X']);
    // The same rival again, after a cut, does not draw again.
    useOpeningStore.setState({ online: -3 });
    await receive(rivalAt(3));
    expect(sidesSent()).toEqual(['O', 'X']);

    await act(async () => { hook.current.sendStartGame(); });
    await flush();
    expect(startOnlineMatch.mock.calls[0][0]).toMatchObject({ mySide: 'O', myName: 'Mao', opponentName: 'Ana' });
    expect(game()).toMatchObject({ playerX: 'Ana', playerO: 'Mao' });
    expect(useOpeningStore.getState().online).toBe(-4);
  });

  it('a rival with an older version keeps playing O', async () => {
    useOpeningStore.setState({ online: 3 });
    await open('host');
    await receive(rivalAt(undefined));
    expect(net().mySide).toBe('X');
    expect(sidesSent()).toEqual(['X', 'O']);
  });

  it.each(['X', 'O'] as const)('the joiner says their balance and plays the side the host sends: %s', async (side) => {
    useOpeningStore.setState({ online: 1 });
    await open('joiner');
    await flush();
    expect(sent('player_joined')).toMatchObject([{ openingBalance: 1 }]);
    const player = (playerId: string, name: string, isHost: boolean, s: 'X' | 'O') => ({ playerId, name, isHost, side: s, ready: false, elo: 0, ping: 0 });
    await receive({ type: 'room_state', rated: true, players: [player('r', 'Ana', true, side === 'X' ? 'O' : 'X'), player(net().myPlayerId, 'Mao', false, side)] });
    await receive({ type: 'game_started', ...wire, rated: true });
    expect(net().mySide).toBe(side);
    expect(game()).toMatchObject(side === 'X' ? { playerX: 'Mao', playerO: 'Ana' } : { playerX: 'Ana', playerO: 'Mao' });
    expect(useOpeningStore.getState().online).toBe(side === 'X' ? 2 : 0);
  });

  it('stores a first move made before the match exists on the server', async () => {
    useOpeningStore.setState({ online: 0 });
    const hook = await open('joiner');
    await receive({ type: 'host_joined', side: 'X', playerId: 'r', name: 'Ana', userId: 'them' });
    await act(async () => { net().assignSides('X'); });
    await receive({ type: 'game_started', ...wire, rated: true });
    await act(async () => { game().makeMove(4, 4); hook.current.sendMove(4, 4); });
    expect(submitOnlineMove).not.toHaveBeenCalled();
    await receive({ type: 'match_started', matchId: 'm1', ...wire, rated: true });
    await flush();
    expect(submitOnlineMove.mock.calls).toEqual([['m1', 1, 4, 4]]);
  });
});
