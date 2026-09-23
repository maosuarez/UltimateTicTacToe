import { describe, expect, it, vi } from 'vitest';

const channelTopics: string[] = [];
const joined = new Set<string>();

// Mirrors supabase-js: channel() hands back the existing channel for a topic,
// and on() throws once that channel has been subscribed.
function makeChannel(topic: string) {
  const channel = {
    on: () => {
      if (joined.has(topic)) {
        throw new Error(`cannot add postgres_changes callbacks for realtime:${topic} after subscribe()`);
      }
      return channel;
    },
    subscribe: () => { joined.add(topic); return channel; },
  };
  return channel;
}
const channels = new Map<string, ReturnType<typeof makeChannel>>();
const removeChannel = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    channel: (topic: string) => {
      channelTopics.push(topic);
      const existing = channels.get(topic) ?? makeChannel(topic);
      channels.set(topic, existing);
      return existing;
    },
    removeChannel,
  }),
}));
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');

describe('supabaseService.friends.subscribeToChanges', () => {
  it('subscribes twice for the same user without reusing a joined channel', () => {
    const first = supabaseService.friends.subscribeToChanges('u1', vi.fn());
    const second = supabaseService.friends.subscribeToChanges('u1', vi.fn());

    expect(channelTopics).toHaveLength(2);
    expect(channelTopics[0]).not.toBe(channelTopics[1]);

    first();
    second();
    expect(removeChannel).toHaveBeenCalledTimes(2);
  });
});
