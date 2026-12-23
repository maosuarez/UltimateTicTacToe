// friend-presence.ts — Opens the private Realtime channels behind friend
// presence. Each user publishes in `presence:user:<id>`; who may join is decided
// by row level security (see the friend_presence migration).

import { randomUUID } from 'expo-crypto';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { FriendOnlineStatus } from '../types/friends.types';
import { combineSessions } from '../utils/presence';

/** Topics that are still being left. Joining one again has to wait. */
const leaving = new Map<string, Promise<unknown>>();

/** Joins a user's channel and returns a function that leaves it. */
function join(client: SupabaseClient, userId: string, sessionKey: string, setUp: (channel: RealtimeChannel) => void): () => void {
  const topic = `presence:user:${userId}`;
  let channel: RealtimeChannel | null = null;
  let left = false;

  void (async () => {
    while (leaving.has(topic)) await leaving.get(topic);
    await client.realtime.setAuth(); // private channels need the user's token
    if (left) return;
    channel = client.channel(topic, { config: { private: true, presence: { key: sessionKey } } });
    setUp(channel);
  })().catch(() => { /* Realtime unreachable: no status is shown */ });

  return () => {
    left = true;
    if (!channel) return;
    const done = client.removeChannel(channel).catch(() => {}).finally(() => leaving.delete(topic));
    leaving.set(topic, done);
  };
}

export interface PresencePublisher {
  setStatus: (status: 'online' | 'away') => void;
  stop: () => void;
}

export function publishPresence(client: SupabaseClient, userId: string): PresencePublisher {
  let status: 'online' | 'away' = 'online';
  let track: (() => void) | null = null;
  const stop = join(client, userId, randomUUID(), (channel) => {
    channel.subscribe((state) => {
      // Also after a reconnection, which starts with an empty presence.
      track = state === 'SUBSCRIBED' ? () => void channel.track({ status }) : null;
      track?.();
    });
  });
  return { stop, setStatus: (next) => { status = next; track?.(); } };
}

/** Calls `onStatus` with null while the status is unknown: not connected, or not allowed. */
export function watchPresence(client: SupabaseClient, userId: string, onStatus: (status: FriendOnlineStatus | null) => void): () => void {
  return join(client, userId, '', (channel) => {
    channel
      .on('presence', { event: 'sync' }, () => {
        const sessions = Object.values(channel.presenceState<{ status?: unknown }>()).flat();
        onStatus(combineSessions(sessions.map((s) => s.status)));
      })
      .subscribe((state) => { if (state !== 'SUBSCRIBED') onStatus(null); });
  });
}
