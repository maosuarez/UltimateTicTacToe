// friends.store.ts — Zustand store for the social/friends system.
// Delegates all Supabase access to supabaseService.friends.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { FriendEntry, FriendOnlineStatus, FriendRequest } from '@/types/friends.types';
import type { UserProfile } from '@/types/user.types';
import { supabaseService } from '@/services/supabase.service';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import { stopPresence, syncPresence } from './friend-presence';

interface FriendsStore {
  friends: FriendEntry[];
  /** Received and waiting for the user's answer. */
  requests: FriendRequest[];
  /** Sent by the user and not answered yet. */
  sentRequests: FriendRequest[];
  suggested: UserProfile[];
  /** Known status of friends, by user id. */
  presence: Record<string, FriendOnlineStatus>;
  /** Friends shown on screen, whose status goes first when there are too many. */
  visibleFriendIds: string[];
  loading: boolean;
  error: ErrorKey | null;
  /** Consumers currently sharing the friendships Realtime channel. */
  subscribersCount: number;

  fetchFriends: (userId: string) => Promise<void>;
  fetchRequests: (userId: string) => Promise<void>;
  fetchSuggested: (userId: string) => Promise<void>;
  sendRequest: (requesterId: string, username: string) => Promise<void>;
  sendRequestById: (requesterId: string, addresseeId: string) => Promise<void>;
  acceptRequest: (friendshipId: string, userId: string) => Promise<void>;
  rejectRequest: (friendshipId: string, userId: string) => Promise<void>;
  /** Withdraws a sent request; rejects on failure. */
  cancelRequest: (friendshipId: string, userId: string) => Promise<void>;
  /** Ends a friendship; rejects on failure. */
  removeFriend: (friendshipId: string, userId: string) => Promise<void>;
  setVisibleFriends: (friendIds: string[]) => void;
  /**
   * Live-refreshes friends and requests on friendship changes, shares the user's
   * presence and follows that of their friends; returns an unsubscribe.
   * Reference-counted: concurrent callers share one channel, torn down by the last release.
   */
  subscribe: (userId: string) => () => void;
}

// The shared channel's teardown and owner. Kept outside the store state
// because a teardown function is not serializable.
let releaseChannel: (() => void) | null = null;
let channelUserId: string | null = null;
let lastUserId: string | null = null;

/** Keeps the technical detail in the console and only the readable key in the state. */
function failure(scope: string, err: unknown): ErrorKey {
  console.error(`[friends.store] ${scope} failed:`, err);
  return errorKeyOf(err);
}

/**
 * Sent requests and suggestions change together: a player with a pending request
 * is no longer suggested. Runs after a failure too, which often means the lists are old.
 */
async function refreshRequests(userId: string): Promise<void> {
  const { fetchRequests, fetchSuggested } = useFriendsStore.getState();
  await Promise.all([fetchRequests(userId), fetchSuggested(userId)]);
}

/** Asking someone who already asked the user is a yes, not a second request in the other direction. */
async function acceptReceived(friendshipId: string, userId: string): Promise<void> {
  await supabaseService.friends.acceptRequest(friendshipId);
  await Promise.all([useFriendsStore.getState().fetchFriends(userId), refreshRequests(userId)]);
}

export const useFriendsStore = create<FriendsStore>()(
  devtools(
    (set, get) => ({
      friends: [],
      requests: [],
      sentRequests: [],
      suggested: [],
      presence: {},
      visibleFriendIds: [],
      loading: false,
      error: null,
      subscribersCount: 0,

      fetchFriends: async (userId) => {
        set({ loading: true, error: null });
        try {
          const friends = await supabaseService.friends.getFriends(userId);
          set({ friends, loading: false });
        } catch (err) {
          set({ loading: false, error: failure('fetchFriends', err) });
        }
      },

      fetchRequests: async (userId) => {
        try {
          const [requests, sentRequests] = await Promise.all([
            supabaseService.friends.getRequests(userId),
            supabaseService.friends.getSentRequests(userId),
          ]);
          set({ requests, sentRequests });
        } catch (err) {
          set({ error: failure('fetchRequests', err) });
        }
      },

      fetchSuggested: async (userId) => {
        try {
          const suggested = await supabaseService.friends.getSuggested(userId);
          set({ suggested });
        } catch {
          // Suggested is non-critical — silently fail
        }
      },

      sendRequest: async (requesterId, username) => {
        // Failures reach the caller, which shows them next to the control that asked.
        const wanted = username.trim().toLowerCase();
        const received = get().requests.find((r) => r.profile.username.toLowerCase() === wanted);
        if (received) return acceptReceived(received.friendship.id, requesterId);
        try {
          await supabaseService.friends.sendRequest(requesterId, username);
        } finally {
          await refreshRequests(requesterId);
        }
      },

      sendRequestById: async (requesterId, addresseeId) => {
        const received = get().requests.find((r) => r.profile.id === addresseeId);
        if (received) return acceptReceived(received.friendship.id, requesterId);
        try {
          await supabaseService.friends.sendRequestById(requesterId, addresseeId);
        } finally {
          await refreshRequests(requesterId);
        }
      },

      cancelRequest: async (friendshipId, userId) => {
        try {
          await supabaseService.friends.cancelRequest(friendshipId);
        } finally {
          await refreshRequests(userId);
        }
      },

      acceptRequest: async (friendshipId, userId) => {
        try {
          await supabaseService.friends.acceptRequest(friendshipId);
          // Refresh both lists
          await Promise.all([
            get().fetchFriends(userId),
            get().fetchRequests(userId),
          ]);
        } catch (err) {
          set({ error: failure('acceptRequest', err) });
        }
      },

      rejectRequest: async (friendshipId, userId) => {
        try {
          await supabaseService.friends.rejectRequest(friendshipId);
          await get().fetchRequests(userId);
        } catch (err) {
          set({ error: failure('rejectRequest', err) });
        }
      },

      removeFriend: async (friendshipId, userId) => {
        await supabaseService.friends.removeFriend(friendshipId);
        await Promise.all([get().fetchFriends(userId), get().fetchSuggested(userId)]);
      },

      setVisibleFriends: (visibleFriendIds) => set({ visibleFriendIds }),

      subscribe: (userId) => {
        if (channelUserId !== userId) {
          // The lists of another user are not this one's to watch.
          if (lastUserId !== null && lastUserId !== userId) set({ friends: [], requests: [], sentRequests: [], suggested: [] });
          lastUserId = userId;
          stopPresence(setPresence);
          // First consumer, or the user changed: (re)open the channel for this user.
          releaseChannel?.();
          releaseChannel = supabaseService.friends.subscribeToChanges(userId, (friendshipId, event) => {
            const { friends, requests, sentRequests, fetchFriends } = get();
            // A deletion is broadcast for every friendship; only refetch for ours.
            if (event === 'DELETE'
                && !friends.some((f) => f.friendship.id === friendshipId)
                && ![...requests, ...sentRequests].some((r) => r.friendship.id === friendshipId)) {
              return;
            }
            void fetchFriends(userId);
            void refreshRequests(userId);
          });
          channelUserId = userId;
          set({ subscribersCount: 0 });
          followFriends(get());
        }
        set((s) => ({ subscribersCount: s.subscribersCount + 1 }));

        let released = false;
        return () => {
          // Ignore double releases and releases of a channel already replaced.
          if (released || channelUserId !== userId) return;
          released = true;
          const remaining = Math.max(get().subscribersCount - 1, 0);
          set({ subscribersCount: remaining });
          if (remaining === 0) {
            releaseChannel?.();
            releaseChannel = null;
            channelUserId = null;
            stopPresence(setPresence);
          }
        };
      },
    }),
    { name: 'FriendsStore' }
  )
);

function setPresence(friendId: string, status: FriendOnlineStatus | null): void {
  const { [friendId]: current, ...others } = useFriendsStore.getState().presence;
  if ((current ?? null) !== status) useFriendsStore.setState({ presence: status ? { ...others, [friendId]: status } : others });
}

function followFriends({ friends, visibleFriendIds }: Pick<FriendsStore, 'friends' | 'visibleFriendIds'>): void {
  if (channelUserId === null) return;
  syncPresence(channelUserId, friends.map((f) => f.profile.id), visibleFriendIds, setPresence);
}

useFriendsStore.subscribe((state, before) => {
  if (state.friends !== before.friends || state.visibleFriendIds !== before.visibleFriendIds) followFriends(state);
});
