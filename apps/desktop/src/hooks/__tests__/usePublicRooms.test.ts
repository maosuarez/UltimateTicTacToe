// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomListing } from '@/types/api.types';

const listWaiting = vi.hoisted(() => vi.fn());
const events = vi.hoisted(() => ({ add: (_r: unknown): void => {}, remove: (_id: string): void => {} }));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    rooms: {
      listWaiting,
      subscribeToWaiting: (add: (r: unknown) => void, remove: (id: string) => void) => { events.add = add; events.remove = remove; return () => {}; },
    },
  },
}));

import { usePublicRooms } from '../usePublicRooms';

const room = (id: string): RoomListing => ({ id, code: id }) as unknown as RoomListing;
const ids = (rooms: RoomListing[]): string[] => rooms.map((r) => r.id);

describe('usePublicRooms', () => {
  beforeEach(() => listWaiting.mockReset());

  it('keeps the list when the refresh fails, and drops closed rooms once it works', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    listWaiting.mockResolvedValueOnce([room('a'), room('b')]).mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([room('b')]);
    const { result } = renderHook(() => usePublicRooms());
    await waitFor(() => expect(ids(result.current.rooms)).toEqual(['a', 'b']));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(ids(result.current.rooms)).toEqual(['a', 'b']);
    act(() => result.current.retry());
    await waitFor(() => expect(ids(result.current.rooms)).toEqual(['b']));
  });

  it('trusts the subscription over an answer that was already on its way', async () => {
    let answer: (r: RoomListing[]) => void = () => {};
    listWaiting.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
    const { result } = renderHook(() => usePublicRooms());
    act(() => { events.add(room('new')); events.remove('gone'); });
    await act(async () => answer([room('gone'), room('old')]));
    expect(ids(result.current.rooms)).toEqual(['new', 'old']);
  });
});
