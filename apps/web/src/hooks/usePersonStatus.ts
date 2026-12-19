// usePersonStatus.ts — Online dot for a person shown outside the friends list.
// Only what is known is shown: the signed-in user is online, friends follow
// their presence (nothing while it is unknown), anyone else has no dot.

import { useCallback } from 'react';
import { useFriendsStore } from '@/stores/friends.store';
import { useUserStore } from '@/stores/userStore';
import type { FriendOnlineStatus } from '@/types/friends.types';

export function usePersonStatus(): (userId: string) => FriendOnlineStatus | undefined {
  const selfId = useUserStore((s) => s.session?.userId);
  const presence = useFriendsStore((s) => s.presence);
  return useCallback(
    (userId) => (userId === selfId ? 'online' : presence[userId]),
    [selfId, presence],
  );
}
