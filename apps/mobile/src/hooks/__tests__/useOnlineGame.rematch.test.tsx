import { act, renderHook } from '@testing-library/react-native';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import type { GameMsg } from '../../types/network.types';

const mockWs = { msg: null as ((m: GameMsg) => void) | null, send: jest.fn(), disconnect: jest.fn() };
const mockStart = jest.fn();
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
    matches: { startOnlineMatch: (p: unknown) => mockStart(p), getActiveMatch: async () => null, watchPresence: () => () => undefined, touchOnlineMatch: async () => undefined },
  },
  isSupabaseConfigured: () => true,
  newId: () => `id-${Math.random()}`,
}));

import { useGameStore } from '../../stores/gameStore';
import { useNetworkStore } from '../../stores/network.store';
import { useOnlineGame } from '../useOnlineGame';

const ws = mockWs;
const startOnlineMatch = mockStart;

const flush = (): Promise<void> => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
const receive = (msg: GameMsg): Promise<void> => act(async () => { ws.msg?.(msg); });
const sent = (type: GameMsg['type']): GameMsg[] => ws.send.mock.calls.map(([m]) => m as GameMsg).filter((m) => m.type === type);
const net = () => useNetworkStore.getState();
const game = () => useGameStore.getState();
const wire = { timeControlSeconds: 300, incrementSeconds: 3, unlimited: false };
const ask = (id: string, want = true): Promise<void> => receive({ type: 'rematch', want, id });

type Hook = ReturnType<typeof useOnlineGame>;
async function finished(as: 'host' | 'joiner', rivalId?: string): Promise<{ current: Hook }> {
  const { result } = await renderHook(() => useOnlineGame(() => undefined));
  await act(async () => { if (as === 'host') result.current.createRoom('Mao', false, 0, TIME_PRESETS.blitz, true); else result.current.joinRoom('ABC-DEF', 'Mao'); });
  net().setMyUserId('me');
  const rival = { playerId: 'r', name: 'Ana', userId: rivalId };
  if (as === 'host') {
    await receive({ type: 'player_joined', ...rival, appliesIncrement: true });
    await act(async () => { result.current.sendStartGame(); });
  } else {
    await receive({ type: 'host_joined', side: 'X', ...rival });
    await receive({ type: 'game_started', ...wire, rated: true });
    if (rivalId) await receive({ type: 'match_started', matchId: 'm1', ...wire, rated: true });
  }
  await flush();
  await act(async () => { game().applyServerTermination('X', 'timeout'); });
  ws.send.mockClear();
  startOnlineMatch.mockClear();
  return result;
}

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  ws.send.mockReset();
  ws.disconnect.mockReset();
  startOnlineMatch.mockReset().mockResolvedValue(undefined);
  net().reset();
  game().resetGame();
});

describe('online rematch', () => {
  it('starts when both ask: the player who had X creates a new match and the sides change', async () => {
    const hook = await finished('host', 'them');
    await act(async () => { hook.current.requestRematch(); });
    expect(sent('rematch')).toMatchObject([{ want: true }]);
    expect(sent('game_started')).toHaveLength(0);
    expect(game().gameWinner).toBe('X');
    await ask('a1');
    await flush();
    expect(sent('game_started')).toMatchObject([{ rematch: true, timeControlSeconds: 300, rated: true }]);
    expect(startOnlineMatch).toHaveBeenCalledTimes(1);
    expect(startOnlineMatch.mock.calls[0][0]).toMatchObject({ mySide: 'O', myName: 'Mao', opponentName: 'Ana', opponentId: 'them' });
    expect(sent('match_started')).toHaveLength(1);
    expect(net()).toMatchObject({ mySide: 'O', rivalRematch: 'none', rematchAskedAt: null, wasAuthoritative: true });
    expect(game()).toMatchObject({ playerX: 'Ana', playerO: 'Mao', gameWinner: null });
  });

  it('accepting an invitation is the same as asking second', async () => {
    const hook = await finished('host', 'them');
    await ask('a1');
    expect(net().rivalRematch).toBe('asked');
    expect(sent('game_started')).toHaveLength(0);
    await act(async () => { hook.current.requestRematch(); });
    expect(sent('game_started')).toHaveLength(1);
  });

  it('the player who had O waits for the other to start, and plays X next', async () => {
    const hook = await finished('joiner', 'them');
    await act(async () => { hook.current.requestRematch(); });
    await ask('a1');
    expect(sent('game_started')).toHaveLength(0);
    await receive({ type: 'game_started', rematch: true, id: 'g1', ...wire, rated: true });
    expect(startOnlineMatch).not.toHaveBeenCalled();
    // Nothing of the last match is left: its id would claim or save the wrong one.
    expect(net()).toMatchObject({ mySide: 'X', activeMatchId: null, clockSync: null, wasAuthoritative: false });
    expect(game()).toMatchObject({ playerX: 'Mao', playerO: 'Ana', gameWinner: null });
    // The same message twice, as when the connection changes, does not start over.
    await act(async () => { game().makeMove(0, 0); });
    await receive({ type: 'game_started', rematch: true, id: 'g1', ...wire, rated: true });
    expect(game().game.history).toHaveLength(1);
  });

  it('nobody is taken out of a result without asking', async () => {
    await finished('joiner', 'them');
    await receive({ type: 'game_started', rematch: true, id: 'g1', ...wire, rated: true });
    expect(game().gameWinner).toBe('X');
    expect(net().mySide).toBe('O');
  });

  it('tells the rival when leaving, and learns that the rival left', async () => {
    const hook = await finished('host');
    await ask('a1', false);
    expect(net().rivalRematch).toBe('left');
    await act(async () => { hook.current.requestRematch(); });
    expect(sent('rematch')).toHaveLength(0);
    await act(async () => { hook.current.reset(); });
    expect(sent('rematch')).toMatchObject([{ want: false }]);
    expect(ws.disconnect).toHaveBeenLastCalledWith(true);
  });

  it('resigning against a guest tells the guest', async () => {
    const hook = await finished('host');
    await act(async () => { game().startOnlineGame('Mao', 'Ana', TIME_PRESETS.blitz); hook.current.sendResign(); });
    expect(sent('player_resigned')).toEqual([{ type: 'player_resigned', winner: 'O' }]);
  });
});
