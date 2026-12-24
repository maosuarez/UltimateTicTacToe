// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';

const listWaiting = vi.fn();
vi.mock('@/services/supabase.service', () => ({ supabaseService: { rooms: { listWaiting: () => listWaiting() } } }));
const { useQuickMatch } = await import('../useQuickMatch');

const room = (code: string, over = {}): object => ({ code, isPublic: true, baseSeconds: 300, hostId: 'other', ...over });
const enter = (code: string): void => useNetworkStore.setState({ roomCode: code, failure: null });
const rooms = { createRoom: vi.fn(() => { enter('NEW'); return 'NEW'; }), joinRoom: vi.fn(enter), reset: vi.fn(() => useNetworkStore.setState({ roomCode: null, failure: null })) };
const setup = () => renderHook(() => useQuickMatch(rooms)).result.current;

beforeEach(() => {
  vi.clearAllMocks();
  useNetworkStore.getState().reset();
  useUserStore.setState({ session: { userId: 'me' } as never, profile: { rating: 1200 } as never });
});
afterEach(cleanup);

describe('useQuickMatch', () => {
  it('joins a public room of somebody else with the same time', async () => {
    listWaiting.mockResolvedValue([room('MINE', { hostId: 'me' }), room('SLOW', { baseSeconds: 600 }), room('PRIV', { isPublic: false }), room('GOOD')]);
    expect(await setup()(TIME_PRESETS.blitz, 'Ana', () => true)).toBe(true);
    expect(rooms.joinRoom).toHaveBeenCalledWith('GOOD', 'Ana');
    expect(rooms.createRoom).not.toHaveBeenCalled();
  });

  it.each([['nobody waits', () => Promise.resolve([])], ['the list fails', () => Promise.reject(new Error('offline'))]])('opens a room when %s', async (_name, list) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    listWaiting.mockImplementation(list);
    await setup()(TIME_PRESETS.blitz, 'Ana', () => true);
    expect(rooms.createRoom).toHaveBeenCalledWith('Ana', true, 1200, TIME_PRESETS.blitz);
  });

  it('does nothing when the player left meanwhile', async () => {
    listWaiting.mockResolvedValue([room('GOOD')]);
    expect(await setup()(TIME_PRESETS.blitz, 'Ana', () => false)).toBe(false);
    expect(rooms.joinRoom).not.toHaveBeenCalled();
  });

  it('looks again without the rooms whose host is gone, and then opens one', async () => {
    listWaiting.mockResolvedValue([room('A'), room('B'), room('C')]);
    const start = setup();
    await act(async () => { await start(TIME_PRESETS.blitz, 'Ana', () => true); });
    act(() => useNetworkStore.setState({ failure: 'no_host' }));
    await waitFor(() => expect(rooms.joinRoom).toHaveBeenLastCalledWith('B', 'Ana'));
    act(() => useNetworkStore.setState({ failure: 'no_host' }));
    await waitFor(() => expect(rooms.createRoom).toHaveBeenCalledTimes(1));
  });

  it('leaves alone a room the player joined with a code', async () => {
    setup();
    act(() => useNetworkStore.setState({ roomCode: 'CODE', failure: 'no_host' }));
    await act(async () => {});
    expect(rooms.reset).not.toHaveBeenCalled();
  });
});
