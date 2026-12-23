// challenge.service.ts — Friend challenges on the server. Rows are only read
// through Realtime, as a signal; everything else goes through the functions of
// the friend_challenges migration, which hold the rules.

import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import type { ChallengeApi, IncomingChallenge } from '@ultimate-tricki/game-core';

interface PendingRow {
  id: string;
  challenger_id: string;
  username: string;
  avatar_url: string | null;
  rating: number;
  base_seconds: number;
  seconds_left: number;
}

function check(error: PostgrestError | null): void {
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
}

function toIncoming(row: PendingRow): IncomingChallenge {
  return {
    id: row.id,
    from: { id: row.challenger_id, name: row.username, avatarUrl: row.avatar_url },
    rating: row.rating,
    baseSeconds: row.base_seconds,
    secondsLeft: row.seconds_left,
  };
}

let channelSeq = 0;

export function challengeApi(getClient: () => SupabaseClient): ChallengeApi {
  return {
    send: async (friendId, roomCode, baseSeconds) => {
      const { data, error } = await getClient().rpc('send_friend_challenge', { p_friend_id: friendId, p_room_code: roomCode, p_base_seconds: baseSeconds });
      check(error);
      return data as string;
    },

    pending: async () => {
      const { data, error } = await getClient().rpc('get_friend_challenge');
      check(error);
      const [row] = (data ?? []) as PendingRow[];
      return row ? toIncoming(row) : null;
    },

    answer: async (id, accept) => {
      const { data, error } = await getClient().rpc('answer_friend_challenge', { p_id: id, p_accept: accept });
      check(error);
      return typeof data === 'string' ? data : null;
    },

    cancel: async (id) => {
      const { error } = await getClient().rpc('cancel_friend_challenge', { p_id: id });
      check(error);
    },

    follow: (userId, onChange, onReady) => {
      const handle = (payload: { new: unknown }): void => {
        const { id, status } = payload.new as { id?: unknown; status?: unknown };
        if (typeof id === 'string' && typeof status === 'string') onChange({ id, status });
      };
      // A topic of its own per call: a previous channel may still be closing.
      channelSeq += 1;
      const table = { schema: 'public', table: 'friend_challenges' } as const;
      const channel = getClient()
        .channel(`challenges:${userId}:${channelSeq}`)
        .on('postgres_changes', { ...table, event: 'INSERT', filter: `challenged_id=eq.${userId}` }, handle)
        .on('postgres_changes', { ...table, event: 'UPDATE', filter: `challenged_id=eq.${userId}` }, handle)
        .on('postgres_changes', { ...table, event: 'UPDATE', filter: `challenger_id=eq.${userId}` }, handle)
        .subscribe((state) => { if (state === 'SUBSCRIBED') onReady(); });
      return () => { void getClient().removeChannel(channel); };
    },
  };
}
