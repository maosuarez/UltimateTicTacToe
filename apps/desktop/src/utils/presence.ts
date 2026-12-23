import type { FriendOnlineStatus, FriendWithStatus } from '@/types/friends.types';

/** Friends watched at the same time: each one is a Realtime channel. */
export const MAX_WATCHED_FRIENDS = 50;

/** Status of a user from those of their open sessions. */
export function combineSessions(sessions: readonly unknown[]): FriendOnlineStatus {
  if (sessions.includes('online')) return 'online';
  return sessions.includes('away') ? 'away' : 'offline';
}

/** Friends to watch: those on screen first, up to the limit. */
export function friendsToWatch(friendIds: readonly string[], visibleIds: readonly string[]): Set<string> {
  const visible = visibleIds.filter((id) => friendIds.includes(id));
  return new Set([...new Set([...visible, ...friendIds])].slice(0, MAX_WATCHED_FRIENDS));
}

export function searchFriends(friends: readonly FriendWithStatus[], text: string): FriendWithStatus[] {
  const query = text.trim().toLowerCase();
  return friends.filter((f) => f.profile.username.toLowerCase().includes(query));
}

const ORDER: Record<FriendOnlineStatus, number> = { online: 0, away: 1, offline: 2 };

/** Connected friends first; otherwise keeps the order. */
export function byStatus(friends: readonly FriendWithStatus[]): FriendWithStatus[] {
  const rank = ({ onlineStatus }: FriendWithStatus): number => (onlineStatus === null ? 3 : ORDER[onlineStatus]);
  return [...friends].sort((a, b) => rank(a) - rank(b));
}
