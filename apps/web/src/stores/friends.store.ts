// friends.store.ts — Zustand store for the social/friends system.
// Ported from apps/desktop/src/stores/friends.store.ts (Tauri-free).
// Delegates all Supabase access to supabaseService.friends.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { FriendEntry, FriendRequest } from '@/types/friends.types';
import type { UserProfile } from '@/types/user.types';
import { supabaseService } from '@/services/supabase.service';

interface FriendsStore {
  friends: FriendEntry[];
  requests: FriendRequest[];
  suggested: UserProfile[];
  loading: boolean;
  error: string | null;
  /** Consumers currently sharing the friendships Realtime channel. */
  subscribersCount: number;

  fetchFriends: (userId: string) => Promise<void>;
  fetchRequests: (userId: string) => Promise<void>;
  fetchSuggested: (userId: string) => Promise<void>;
  sendRequest: (requesterId: string, username: string) => Promise<void>;
  sendRequestById: (requesterId: string, addresseeId: string) => Promise<void>;
  acceptRequest: (friendshipId: string, userId: string) => Promise<void>;
  rejectRequest: (friendshipId: string, userId: string) => Promise<void>;
  /**
   * Live-refreshes friends and requests on friendship changes; returns an unsubscribe.
   * Reference-counted: concurrent callers share one channel, torn down by the last release.
   */
  subscribe: (userId: string) => () => void;
}

// The shared channel's teardown and owner. Kept outside the store state
// because a teardown function is not serializable.
let releaseChannel: (() => void) | null = null;
let channelUserId: string | null = null;

function extractMessage(err: unknown): string {
  if (err !== null && typeof err === 'object' && 'message' in err) {
    return (err as { message: string }).message;
  }
  return String(err);
}

export const useFriendsStore = create<FriendsStore>()(
  devtools(
    (set, get) => ({
      friends: [],
      requests: [],
      suggested: [],
      loading: false,
      error: null,
      subscribersCount: 0,

      fetchFriends: async (userId) => {
        set({ loading: true, error: null });
        try {
          const friends = await supabaseService.friends.getFriends(userId);
          set({ friends, loading: false });
        } catch (err) {
          set({ loading: false, error: extractMessage(err) });
        }
      },

      fetchRequests: async (userId) => {
        try {
          const requests = await supabaseService.friends.getRequests(userId);
          set({ requests });
        } catch (err) {
          set({ error: extractMessage(err) });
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
        set({ error: null });
        try {
          await supabaseService.friends.sendRequest(requesterId, username);
          // Re-fetch to keep state consistent
          await get().fetchFriends(requesterId);
        } catch (err) {
          set({ error: extractMessage(err) });
          throw err;
        }
      },

      sendRequestById: async (requesterId, addresseeId) => {
        set({ error: null });
        try {
          await supabaseService.friends.sendRequestById(requesterId, addresseeId);
          await get().fetchFriends(requesterId);
        } catch (err) {
          set({ error: extractMessage(err) });
          throw err;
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
          set({ error: extractMessage(err) });
        }
      },

      rejectRequest: async (friendshipId, userId) => {
        try {
          await supabaseService.friends.rejectRequest(friendshipId);
          await get().fetchRequests(userId);
        } catch (err) {
          set({ error: extractMessage(err) });
        }
      },

      subscribe: (userId) => {
        if (channelUserId !== userId) {
          // First consumer, or the user changed: (re)open the channel for this user.
          releaseChannel?.();
          releaseChannel = supabaseService.friends.subscribeToChanges(userId, (friendshipId, event) => {
            const { friends, requests, fetchFriends, fetchRequests } = get();
            // A deletion is broadcast for every friendship; only refetch for ours.
            if (event === 'DELETE'
                && !friends.some((f) => f.friendship.id === friendshipId)
                && !requests.some((r) => r.friendship.id === friendshipId)) {
              return;
            }
            void fetchFriends(userId);
            void fetchRequests(userId);
          });
          channelUserId = userId;
          set({ subscribersCount: 0 });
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
          }
        };
      },
    }),
    { name: 'FriendsStore' }
  )
);
