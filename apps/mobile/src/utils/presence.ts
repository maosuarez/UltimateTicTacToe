import type { FriendOnlineStatus } from '../types/friends.types';

/** Friends watched at the same time: each one is a Realtime channel. */
export const MAX_WATCHED_FRIENDS = 50;

/** Status of a user from those of their open sessions. */
export function combineSessions(sessions: readonly unknown[]): FriendOnlineStatus {
  if (sessions.includes('online')) return 'online';
  return sessions.includes('away') ? 'away' : 'offline';
}
