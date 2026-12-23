import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getAvatars } = vi.hoisted(() => ({ getAvatars: vi.fn() }));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { profile: { getAvatars } } }));

import { useAvatarStore } from '../avatar.store';

const store = () => useAvatarStore.getState();

beforeEach(() => {
  getAvatars.mockReset();
  useAvatarStore.setState({ avatars: {} });
});

describe('avatar store', () => {
  it('asks for every account of a view in one query, and only once', async () => {
    getAvatars.mockResolvedValue({ a: 'preset:wolf', b: null });
    store().request('a');
    store().request('b');
    store().request('a');
    await vi.waitFor(() => expect(store().avatars).toEqual({ a: 'preset:wolf', b: null }));
    store().request('b');
    await Promise.resolve();
    expect(getAvatars.mock.calls).toEqual([[['a', 'b']]]);
  });

  it('asks again after a failure', async () => {
    getAvatars.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ a: 'preset:owl' });
    store().request('a');
    await vi.waitFor(() => expect(getAvatars).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 0));
    expect(store().avatars).toEqual({});
    store().request('a');
    await vi.waitFor(() => expect(store().avatars.a).toBe('preset:owl'));
  });

  it('keeps an avatar saved while an older answer was on its way', async () => {
    let answer: (v: Record<string, string | null>) => void = () => {};
    getAvatars.mockReturnValue(new Promise((r) => { answer = r; }));
    store().request('me');
    await vi.waitFor(() => expect(getAvatars).toHaveBeenCalled());
    store().remember('me', 'preset:knight');
    answer({ me: null });
    await new Promise((r) => setTimeout(r, 0));
    expect(store().avatars.me).toBe('preset:knight');
  });
});
