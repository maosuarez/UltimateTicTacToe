import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { GameMsg } from '@/types/network.types';

const ws = vi.hoisted(() => ({ msg: null as ((m: unknown) => void) | null, send: vi.fn(), joinGroup: vi.fn() }));
vi.mock('@/services/transport/ws.service', () => ({
  WsConnectError: class extends Error {},
  wsService: {
    connect: async () => {}, joinGroup: ws.joinGroup, send: ws.send, disconnect: () => {},
    onMessage: (h: typeof ws.msg) => { ws.msg = h; return () => {}; },
    onStatus: () => () => {},
  },
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { rooms: {}, matches: { watchPresence: () => () => {} } },
  isSupabaseConfigured: () => false,
}));
vi.mock('@/services/audio.service', () => ({ playMatchFound: vi.fn() }));

import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useOnlineGame } from '../useOnlineGame';

const receive = (msg: GameMsg): void => act(() => ws.msg?.(msg));
const moves = (): number => useGameStore.getState().game.history.length;
const chat = (): string[] => useNetworkStore.getState().chatItems.filter((c) => c.kind === 'msg').map((c) => c.text);

function startAsJoiner(): ReturnType<typeof renderHook<ReturnType<typeof useOnlineGame>, unknown>> {
  const hook = renderHook(() => useOnlineGame(() => {}));
  act(() => hook.result.current.joinRoom('ABC-234', 'Ana'));
  receive({ type: 'game_started', timeControlSeconds: 300, incrementSeconds: 0, unlimited: false });
  return hook;
}

beforeEach(() => {
  ws.send.mockClear();
  ws.joinGroup.mockClear();
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('useOnlineGame relayed moves and chat', () => {
  it('applies a move delivered twice once', () => {
    startAsJoiner();
    receive({ type: 'move', sb: 0, cell: 0, n: 1 });
    receive({ type: 'move', sb: 0, cell: 0, n: 1 });
    expect(moves()).toBe(1);
  });

  it('puts moves in order when one arrives early', () => {
    startAsJoiner();
    receive({ type: 'move', sb: 0, cell: 1, n: 2 });
    expect(moves()).toBe(0);
    receive({ type: 'move', sb: 0, cell: 0, n: 1 });
    expect(moves()).toBe(2);
    expect(useGameStore.getState().game.history.map((h) => h.cell)).toEqual([0, 1]);
  });

  it('still applies moves from older clients, which carry no number', () => {
    startAsJoiner();
    receive({ type: 'move', sb: 0, cell: 0 });
    expect(moves()).toBe(1);
  });

  it('numbers the moves it sends', () => {
    const { result } = startAsJoiner();
    receive({ type: 'move', sb: 0, cell: 0, n: 1 });
    act(() => { useGameStore.getState().makeMove(0, 1); result.current.sendMove(0, 1); });
    expect(ws.send).toHaveBeenLastCalledWith({ type: 'move', sb: 0, cell: 1, n: 2 });
  });

  it('shows a chat message delivered twice once, and keeps messages without an id', () => {
    startAsJoiner();
    receive({ type: 'chat', from: 'Mao', text: 'hi', t: '10:00', id: 'm1' });
    receive({ type: 'chat', from: 'Mao', text: 'hi', t: '10:00', id: 'm1' });
    receive({ type: 'chat', from: 'Old', text: 'a', t: '10:00' });
    receive({ type: 'chat', from: 'Old', text: 'a', t: '10:00' });
    expect(chat()).toEqual(['hi', 'a', 'a']);
  });

  it('gives each sent chat message an id', () => {
    const { result } = startAsJoiner();
    act(() => result.current.sendChat('hello'));
    expect(ws.send).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'chat', text: 'hello', id: expect.any(String) }));
  });

  it('moves to the match topic when the host announces it', () => {
    startAsJoiner();
    receive({ type: 'match_started', matchId: 'm-1', timeControlSeconds: 300, incrementSeconds: 3, unlimited: false });
    expect(ws.joinGroup).toHaveBeenCalledWith('m-1');
  });
});
