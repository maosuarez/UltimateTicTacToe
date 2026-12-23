// useFriends.ts — Loads friend list, pending requests, and suggestions for the
// current authenticated user.
// Adapted from apps/desktop/src/hooks/useFriends.ts: uses useAuthSession()
// instead of userStore for session identity (web has no userStore).

import { useEffect, useCallback, useMemo } from 'react';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useFriendsStore } from '@/stores/friends.store';
import type { ErrorKey } from '@/utils/errorMessage';
import type { FriendRequest, FriendWithStatus } from '@/types/friends.types';
import type { UserProfile } from '@/types/user.types';

interface UseFriendsResult {
  friends: FriendWithStatus[];
  requests: FriendRequest[];
  sentRequests: FriendRequest[];
  suggested: UserProfile[];
  onlineCount: number;
  awayCount: number;
  offlineCount: number;
  loading: boolean;
  error: ErrorKey | null;
  /** Refetches the three lists after a failed load. */
  refresh: () => void;
  sendRequest: (username: string) => Promise<void>;
  acceptRequest: (friendshipId: string) => Promise<void>;
  rejectRequest: (friendshipId: string) => Promise<void>;
  cancelRequest: (friendshipId: string) => Promise<void>;
  removeFriend: (friendshipId: string) => Promise<void>;
}

export function useFriends(): UseFriendsResult {
  const { session } = useAuthSession();
  const {
    friends: entries,
    presence,
    requests,
    sentRequests,
    suggested,
    loading,
    error,
    fetchFriends,
    fetchRequests,
    fetchSuggested,
    sendRequest: storeSendRequest,
    acceptRequest: storeAcceptRequest,
    rejectRequest: storeRejectRequest,
    cancelRequest: storeCancelRequest,
    removeFriend: storeRemoveFriend,
    subscribe,
  } = useFriendsStore();

  useEffect(() => {
    if (session?.userId) {
      void fetchFriends(session.userId);
      void fetchRequests(session.userId);
      void fetchSuggested(session.userId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.userId]);

  // Incoming requests, acceptances and removals show up without a reload.
  useEffect(() => {
    if (!session?.userId) return;
    return subscribe(session.userId);
  }, [session?.userId, subscribe]);

  const refresh = useCallback((): void => {
    if (!session?.userId) return;
    void fetchFriends(session.userId);
    void fetchRequests(session.userId);
    void fetchSuggested(session.userId);
  }, [session?.userId, fetchFriends, fetchRequests, fetchSuggested]);

  const sendRequest = useCallback(
    async (username: string): Promise<void> => {
      if (!session?.userId) return;
      await storeSendRequest(session.userId, username);
    },
    [session?.userId, storeSendRequest]
  );

  const acceptRequest = useCallback(
    async (friendshipId: string): Promise<void> => {
      if (!session?.userId) return;
      await storeAcceptRequest(friendshipId, session.userId);
    },
    [session?.userId, storeAcceptRequest]
  );

  const rejectRequest = useCallback(
    async (friendshipId: string): Promise<void> => {
      if (!session?.userId) return;
      await storeRejectRequest(friendshipId, session.userId);
    },
    [session?.userId, storeRejectRequest]
  );

  const cancelRequest = useCallback(
    async (friendshipId: string): Promise<void> => {
      if (!session?.userId) return;
      await storeCancelRequest(friendshipId, session.userId);
    },
    [session?.userId, storeCancelRequest]
  );

  const removeFriend = useCallback(
    async (friendshipId: string): Promise<void> => {
      if (!session?.userId) return;
      await storeRemoveFriend(friendshipId, session.userId);
    },
    [session?.userId, storeRemoveFriend]
  );

  const friends = useMemo(
    () => entries.map((f) => ({ ...f, onlineStatus: presence[f.profile.id] ?? null })),
    [entries, presence]
  );
  const onlineCount = friends.filter((f) => f.onlineStatus === 'online').length;
  const awayCount = friends.filter((f) => f.onlineStatus === 'away').length;
  const offlineCount = friends.filter((f) => f.onlineStatus === 'offline').length;

  return {
    friends,
    requests,
    sentRequests,
    suggested,
    onlineCount,
    awayCount,
    offlineCount,
    loading,
    error,
    refresh,
    sendRequest,
    acceptRequest,
    rejectRequest,
    cancelRequest,
    removeFriend,
  };
}
