import { renderHook, act } from '@testing-library/react-native';
import { timed } from '@ultimate-tricki/game-core';
import type { GameMsg } from '../../types/network.types';

let handler: ((m: GameMsg) => void) | null = null;
const sent: GameMsg[] = [];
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
  supabaseService: { rooms: { create: jest.fn(), updateStatus: jest.fn().mockResolvedValue(undefined), delete: jest.fn(), deleteAllWaitingForHost: jest.fn() }, matches: {} },
  isSupabaseConfigured: () => false,
  newId: () => `id-${Math.random().toString(16).slice(2)}`,
}));

import { useOnlineGame } from '../useOnlineGame';
import { useNetworkStore } from '../../stores/network.store';
import { useGameStore } from '../../stores/gameStore';

beforeEach(() => {
  sent.length = 0;
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
});

describe('useOnlineGame', () => {
  it('joiner starts the game with the host-provided time control', async () => {
    const onStart = jest.fn();
    await renderHook(() => useOnlineGame(onStart));
    await act(async () => {
      useNetworkStore.getState().joinRoom('ABC-123', 'Bea', 'me');
      useNetworkStore.getState().setPlayers([
        { playerId: 'host', name: 'Ana', side: 'X', ready: true, elo: 0, ping: 0, isHost: true },
        { playerId: 'me', name: 'Bea', side: 'O', ready: true, elo: 0, ping: 0, isHost: false },
      ]);
      handler?.({ type: 'game_started', timeControlSeconds: 600, incrementSeconds: 5 });
    });
    expect(onStart).toHaveBeenCalled();
    expect(useGameStore.getState()).toMatchObject({ mode: 'online', playerX: 'Ana', playerO: 'Bea', timeControl: timed(600, 5) });
    expect(useNetworkStore.getState().phase).toBe('playing');
  });

  it('host offers the increment only to a joiner that applies it', async () => {
    const { result } = await renderHook(() => useOnlineGame(() => undefined));
    for (const [appliesIncrement, incrementSeconds] of [[true, 5], [undefined, 0]] as const) {
      sent.length = 0;
      await act(async () => {
        result.current.createRoom('Ana', true, 0, timed(600, 5));
        handler?.({ type: 'player_joined', name: 'Bea', playerId: 'b', appliesIncrement });
      });
      expect(sent).toContainEqual({ type: 'game_started', timeControlSeconds: 600, incrementSeconds, unlimited: false, rated: true });
    }
  });

  it('applies server terminations broadcast by the peer', async () => {
    await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      useNetworkStore.setState({ mySide: 'X' });
      useGameStore.getState().startOnlineGame('A', 'B', timed(300));
      handler?.({ type: 'player_resigned', winner: 'O' });
    });
    // Nobody resigns for the other player.
    expect(useGameStore.getState().gameWinner).toBeNull();
    await act(async () => handler?.({ type: 'player_resigned', winner: 'X' }));
    expect(useGameStore.getState()).toMatchObject({ gameWinner: 'X', terminationReason: 'resignation' });
  });

  it('non-authoritative resign resolves locally in favour of the opponent', async () => {
    const { result } = await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      useNetworkStore.getState().createRoom('Ana', 'p1');
      useNetworkStore.getState().assignSides('X');
      useGameStore.getState().startOnlineGame('Ana', 'Bea', timed(300));
      result.current.sendResign();
    });
    expect(useGameStore.getState()).toMatchObject({ gameWinner: 'O', terminationReason: 'resignation' });
  });

  it('applies clock_sync to the network store', async () => {
    await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => handler?.({ type: 'clock_sync', moveCount: 2, nextTurn: 'X', timeRemainingX: 280, timeRemainingO: 290, lastTurnStartedAt: new Date().toISOString() }));
    expect(useNetworkStore.getState().clockSync).toMatchObject({ moveCount: 2, turn: 'X', timeRemainingO: 290 });
  });

  it('applies a move delivered twice once, in order, and keeps moves without a number', async () => {
    await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      useGameStore.getState().startOnlineGame('A', 'B', timed(300));
      handler?.({ type: 'move', sb: 0, cell: 1, n: 2 });
      handler?.({ type: 'move', sb: 0, cell: 0, n: 1 });
      handler?.({ type: 'move', sb: 0, cell: 0, n: 1 });
    });
    expect(useGameStore.getState().game.history.map((h) => h.cell)).toEqual([0, 1]);
    await act(async () => handler?.({ type: 'move', sb: 1, cell: 2 }));
    expect(useGameStore.getState().game.history).toHaveLength(3);
  });

  it('shows a chat message delivered twice once', async () => {
    await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      handler?.({ type: 'chat', from: 'Ana', text: '', code: 'luck', t: '10:00', id: 'm1' });
      handler?.({ type: 'chat', from: 'Ana', text: '', code: 'luck', t: '10:00', id: 'm1' });
    });
    expect(useNetworkStore.getState().chatItems.filter((c) => c.kind === 'msg')).toHaveLength(1);
  });

  it('shows neither free text nor codes that are not on the list', async () => {
    await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      handler?.({ type: 'chat', from: 'Ana', text: 'an insult', t: '10:00', id: 'm1' });
      handler?.({ type: 'chat', from: 'Ana', text: '', code: 'an insult', t: '10:00', id: 'm2' });
    });
    expect(useNetworkStore.getState().chatItems.filter((c) => c.kind === 'msg')).toHaveLength(0);
  });
});
