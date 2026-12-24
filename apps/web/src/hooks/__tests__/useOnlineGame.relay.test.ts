import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { GameMsg } from '@/types/network.types';

const ws = vi.hoisted(() => ({ msg: null as ((m: unknown) => void) | null, send: vi.fn(), joinGroup: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/services/transport/ws.service', () => ({
  WsConnectError: class extends Error {},
  wsService: {
    connect: async () => {}, joinGroup: ws.joinGroup, send: ws.send, disconnect: () => {},
    onMessage: (h: typeof ws.msg) => { ws.msg = h; return () => {}; },
    onStatus: () => () => {},
  },
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { rooms: {}, matches: { watchPresence: () => () => {}, touchOnlineMatch: async () => undefined } },
  isSupabaseConfigured: () => false,
}));
vi.mock('@/services/audio.service', () => ({ playMatchFound: vi.fn() }));

import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useOnlineGame } from '../useOnlineGame';

const receive = (msg: GameMsg): void => act(() => ws.msg?.(msg));
const moves = (): number => useGameStore.getState().game.history.length;
const chat = (): string[] => useNetworkStore.getState().chatItems.flatMap((c) => (c.kind === 'msg' ? c.code : []));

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

  it('shows a chat message delivered twice once', () => {
    startAsJoiner();
    receive({ type: 'chat', from: 'Mao', text: '', code: 'luck', t: '10:00', id: 'm1' });
    receive({ type: 'chat', from: 'Mao', text: '', code: 'luck', t: '10:00', id: 'm1' });
    expect(chat()).toEqual(['luck']);
  });

  it('shows neither free text nor codes that are not on the list, and names the sender itself', () => {
    startAsJoiner();
    act(() => useNetworkStore.getState().addPlayer({ playerId: 'host', name: 'Leo', side: 'X', isHost: true, ready: true, elo: 0, ping: 0 }));
    receive({ type: 'chat', from: 'Mao', text: 'an insult', t: '10:00', id: 'm1' });
    receive({ type: 'chat', from: 'Mao', text: '', code: 'an insult', t: '10:00', id: 'm2' });
    expect(chat()).toEqual([]);
    receive({ type: 'chat', from: 'an insult', text: '', code: 'happy', t: '10:00', id: 'm3' });
    expect(useNetworkStore.getState().chatItems.at(-1)).toMatchObject({ from: 'Leo', code: 'happy', mine: false });
  });

  it('shows nothing from a muted rival, nor two messages in a row', () => {
    startAsJoiner();
    act(() => useNetworkStore.getState().setChatMuted(true));
    receive({ type: 'chat', from: 'Mao', text: '', code: 'luck', t: '10:00', id: 'm1' });
    expect(chat()).toEqual([]);
    act(() => useNetworkStore.getState().setChatMuted(false));
    receive({ type: 'chat', from: 'Mao', text: '', code: 'luck', t: '10:00', id: 'm2' });
    receive({ type: 'chat', from: 'Mao', text: '', code: 'happy', t: '10:00', id: 'm3' });
    expect(chat()).toEqual(['luck']);
  });

  it('sends the code of a message once, then waits before the next', () => {
    vi.useFakeTimers();
    const { result } = startAsJoiner();
    act(() => result.current.sendChat('luck'));
    expect(ws.send).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'chat', code: 'luck', text: '', id: expect.any(String) }));
    ws.send.mockClear();
    act(() => result.current.sendChat('happy'));
    expect(ws.send).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(3000); });
    act(() => result.current.sendChat('happy'));
    expect(ws.send).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('moves to the match topic when the host announces it', () => {
    startAsJoiner();
    receive({ type: 'match_started', matchId: 'm-1', timeControlSeconds: 300, incrementSeconds: 3, unlimited: false });
    expect(ws.joinGroup).toHaveBeenCalledWith('m-1');
  });
});
