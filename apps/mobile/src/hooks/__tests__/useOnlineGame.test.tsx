import { renderHook, act } from '@testing-library/react-native';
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
  supabaseService: { rooms: { create: jest.fn(), updateStatus: jest.fn(), delete: jest.fn(), deleteAllWaitingForHost: jest.fn() }, matches: {} },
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
      handler?.({ type: 'game_started', timeControlSeconds: 600 });
    });
    expect(onStart).toHaveBeenCalled();
    expect(useGameStore.getState()).toMatchObject({ mode: 'online', playerX: 'Ana', playerO: 'Bea', initialTime: 600 });
    expect(useNetworkStore.getState().phase).toBe('playing');
  });

  it('applies server terminations broadcast by the peer', async () => {
    await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      useGameStore.getState().startOnlineGame('A', 'B', 300);
      handler?.({ type: 'player_resigned', winner: 'X' });
    });
    expect(useGameStore.getState()).toMatchObject({ gameWinner: 'X', terminationReason: 'resignation' });
  });

  it('non-authoritative resign resolves locally in favour of the opponent', async () => {
    const { result } = await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => {
      useNetworkStore.getState().createRoom('Ana', 'p1');
      useGameStore.getState().startOnlineGame('Ana', 'Bea', 300);
      result.current.sendResign();
    });
    expect(useGameStore.getState()).toMatchObject({ gameWinner: 'O', terminationReason: 'resignation' });
  });

  it('applies clock_sync to the network store', async () => {
    await renderHook(() => useOnlineGame(() => undefined));
    await act(async () => handler?.({ type: 'clock_sync', moveCount: 2, nextTurn: 'X', timeRemainingX: 280, timeRemainingO: 290, lastTurnStartedAt: new Date().toISOString() }));
    expect(useNetworkStore.getState().clockSync).toMatchObject({ moveCount: 2, turn: 'X', timeRemainingO: 290 });
  });
});
