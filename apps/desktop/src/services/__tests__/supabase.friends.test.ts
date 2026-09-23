import { beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (payload: { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; new: unknown; old: unknown }) => void;

const ilike = vi.fn();
const limit = vi.fn();
const insert = vi.fn();
const bindings: Array<{ filter: { event: string; filter?: string }; handler: Handler }> = [];
const channel = {
  on: (_type: string, filter: { event: string; filter?: string }, handler: Handler) => {
    bindings.push({ filter, handler });
    return channel;
  },
  subscribe: () => channel,
};
const removeChannel = vi.fn();
const channelTopics: string[] = [];
const profilesQuery = { select: () => profilesQuery, ilike: (...a: unknown[]) => { ilike(...a); return profilesQuery; }, limit };

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => (table === 'profiles' ? profilesQuery : { insert }),
    channel: (topic: string) => { channelTopics.push(topic); return channel; },
    removeChannel,
  }),
}));
vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');

beforeEach(() => {
  vi.clearAllMocks();
  bindings.length = 0;
  insert.mockResolvedValue({ error: null });
});

describe('supabaseService.friends.sendRequest', () => {
  it('looks the username up case-insensitively and trimmed', async () => {
    limit.mockResolvedValue({ data: [{ id: 'u2', username: 'maosuarez' }], error: null });

    await supabaseService.friends.sendRequest('u1', '  MaoSuarez ');

    expect(ilike).toHaveBeenCalledWith('username', 'MaoSuarez');
    expect(insert).toHaveBeenCalledWith({ requester_id: 'u1', addressee_id: 'u2' });
  });

  it('escapes LIKE wildcards so an underscore matches only itself', async () => {
    limit.mockResolvedValue({ data: [{ id: 'u2', username: 'mao_x' }], error: null });

    await supabaseService.friends.sendRequest('u1', 'mao_x%');

    expect(ilike).toHaveBeenCalledWith('username', 'mao\\_x\\%');
  });

  it('prefers the exact-case match when several names differ only by case', async () => {
    limit.mockResolvedValue({ data: [{ id: 'a', username: 'Mao' }, { id: 'b', username: 'mao' }], error: null });

    await supabaseService.friends.sendRequest('u1', 'mao');

    expect(insert).toHaveBeenCalledWith({ requester_id: 'u1', addressee_id: 'b' });
  });

  it('rejects an unknown username without inserting', async () => {
    limit.mockResolvedValue({ data: [], error: null });

    await expect(supabaseService.friends.sendRequest('u1', 'nobody')).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
    expect(insert).not.toHaveBeenCalled();
  });
});

describe('supabaseService.friends.subscribeToChanges', () => {
  it('filters INSERT/UPDATE to both sides of the user and passes ids for every event', () => {
    const onChange = vi.fn();
    const unsubscribe = supabaseService.friends.subscribeToChanges('u1', onChange);

    expect(bindings.map((b) => `${b.filter.event}:${b.filter.filter ?? '*'}`)).toEqual([
      'INSERT:requester_id=eq.u1', 'INSERT:addressee_id=eq.u1',
      'UPDATE:requester_id=eq.u1', 'UPDATE:addressee_id=eq.u1',
      'DELETE:*',
    ]);

    bindings[1].handler({ eventType: 'INSERT', new: { id: 'f1' }, old: {} });
    bindings[4].handler({ eventType: 'DELETE', new: {}, old: { id: 'f2' } });
    expect(onChange).toHaveBeenNthCalledWith(1, 'f1', 'INSERT');
    expect(onChange).toHaveBeenNthCalledWith(2, 'f2', 'DELETE');

    unsubscribe();
    expect(removeChannel).toHaveBeenCalledWith(channel);
  });

  it('opens each subscription on its own channel topic so a joined channel is never reused', () => {
    channelTopics.length = 0;
    const first = supabaseService.friends.subscribeToChanges('u1', vi.fn());
    const second = supabaseService.friends.subscribeToChanges('u1', vi.fn());

    expect(channelTopics).toHaveLength(2);
    expect(channelTopics[0]).toMatch(/^friendships:u1:/);
    expect(channelTopics[0]).not.toBe(channelTopics[1]);

    first();
    second();
  });
});
