// friend-presence.ts — Keeps the open presence channels in step with the friend
// list. Kept outside the store state because channels are not serializable.

import { supabaseService } from '@/services/supabase.service';
import type { FriendOnlineStatus } from '@/types/friends.types';
import { friendsToWatch } from '@/utils/presence';

/** How long every tab stays hidden before its user shows as away. */
export const AWAY_AFTER_MS = 5 * 60_000;

let stopPublishing: (() => void) | null = null;
const watched = new Map<string, () => void>();

/** Publishes this session as online, or away once the page has been hidden for a while. */
function startPublishing(userId: string): () => void {
  const publisher = supabaseService.friends.publishPresence(userId);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const followVisibility = (): void => {
    clearTimeout(timer);
    if (document.hidden) timer = setTimeout(() => publisher.setStatus('away'), AWAY_AFTER_MS);
    else publisher.setStatus('online');
  };
  followVisibility();
  document.addEventListener('visibilitychange', followVisibility);
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', followVisibility);
    publisher.stop();
  };
}

/** Opens the missing channels and leaves those of people who are no longer friends. */
export function syncPresence(
  userId: string,
  friendIds: readonly string[],
  visibleIds: readonly string[],
  onStatus: (friendId: string, status: FriendOnlineStatus | null) => void,
): void {
  // Nobody can see the status of a user without friends.
  if (friendIds.length === 0) { stopPresence(onStatus); return; }
  stopPublishing ??= startPublishing(userId);

  const wanted = friendsToWatch(friendIds, visibleIds);
  for (const [id, leave] of watched) {
    if (wanted.has(id)) continue;
    watched.delete(id);
    leave();
    onStatus(id, null);
  }
  for (const id of wanted) {
    if (watched.has(id)) continue;
    watched.set(id, supabaseService.friends.watchPresence(id, (status) => { if (watched.has(id)) onStatus(id, status); }));
  }
}

export function stopPresence(onStatus: (friendId: string, status: null) => void): void {
  stopPublishing?.();
  stopPublishing = null;
  for (const [id, leave] of [...watched]) {
    watched.delete(id);
    leave();
    onStatus(id, null);
  }
}
