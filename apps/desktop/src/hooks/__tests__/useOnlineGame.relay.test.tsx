// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { GameMsg } from '@/types/network.types';

const ws = vi.hoisted(() => ({ msg: null as ((m: unknown) => void) | null, send: vi.fn(), connect: vi.fn(async () => {}) }));
vi.mock('@/services/transport/ws.service', () => ({
  wsService: {
    connect: ws.connect, joinGroup: vi.fn(), send: ws.send, disconnect: () => {},
    onMessage: (h: typeof ws.msg) => { ws.msg = h; return () => {}; },
    onStatus: () => () => {},
  },
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { rooms: { deleteAllWaitingForHost: async () => {}, create: async () => {}, updateStatus: async () => {} }, matches: { watchPresence: () => () => {}, touchOnlineMatch: async () => undefined } },
  isSupabaseConfigured: () => false,
}));
vi.mock('@/services/audio.service', () => ({ playMatchFound: vi.fn() }));

import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useOnlineGame } from '../useOnlineGame';

const receive = (msg: GameMsg): void => act(() => ws.msg?.(msg));
const cells = (): number[] => useGameStore.getState().game.history.map((h) => h.cell);

function startAsJoiner(): ReturnType<typeof renderHook<ReturnType<typeof useOnlineGame>, unknown>> {
  const hook = renderHook(() => useOnlineGame(() => {}));
  act(() => hook.result.current.joinRoom('ABC-234', 'Ana'));
  receive({ type: 'game_started', timeControlSeconds: 300, incrementSeconds: 0, unlimited: false });
  return hook;
}

beforeEach(() => {
  ws.send.mockClear();
  ws.connect.mockClear();
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('useOnlineGame relayed moves and chat', () => {
  it('connects scoped to the room code', async () => {
    startAsJoiner();
    await act(async () => {});
    expect(ws.connect).toHaveBeenCalledWith(expect.any(String), 'ABC-234');
  });

  it('applies a move delivered twice once and in order', () => {
    startAsJoiner();
    receive({ type: 'move', sb: 0, cell: 1, n: 2 });
    receive({ type: 'move', sb: 0, cell: 0, n: 1 });
    receive({ type: 'move', sb: 0, cell: 0, n: 1 });
    expect(cells()).toEqual([0, 1]);
  });

  it('still applies moves from older clients', () => {
    startAsJoiner();
    receive({ type: 'move', sb: 0, cell: 0 });
    expect(cells()).toEqual([0]);
  });

  it('numbers the moves it sends and gives chat an id', () => {
    const { result } = startAsJoiner();
    receive({ type: 'move', sb: 0, cell: 0, n: 1 });
    act(() => { useGameStore.getState().makeMove(0, 1); result.current.sendMove(0, 1); });
    expect(ws.send).toHaveBeenLastCalledWith({ type: 'move', sb: 0, cell: 1, n: 2 });
    act(() => result.current.sendChat('luck'));
    expect(ws.send).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'chat', code: 'luck', text: '', id: expect.any(String) }));
  });

  it('shows a chat message delivered twice once', () => {
    startAsJoiner();
    receive({ type: 'chat', from: 'Mao', text: '', code: 'luck', t: '10:00', id: 'm1' });
    receive({ type: 'chat', from: 'Mao', text: '', code: 'luck', t: '10:00', id: 'm1' });
    expect(useNetworkStore.getState().chatItems.filter((c) => c.kind === 'msg')).toHaveLength(1);
  });

  it('shows neither free text nor codes that are not on the list', () => {
    startAsJoiner();
    receive({ type: 'chat', from: 'Mao', text: 'an insult', t: '10:00', id: 'm1' });
    receive({ type: 'chat', from: 'Mao', text: '', code: 'an insult', t: '10:00', id: 'm2' });
    expect(useNetworkStore.getState().chatItems.filter((c) => c.kind === 'msg')).toHaveLength(0);
  });
});
