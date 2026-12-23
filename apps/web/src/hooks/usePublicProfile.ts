// usePublicProfile.ts — Loads a user profile and their stats by userId.
// Used when viewing another player's public profile page.
// Adapted from apps/desktop/src/hooks/usePublicProfile.ts: uses useAuthSession()
// instead of userStore for session identity (web has no userStore).

import { useState, useEffect, useCallback } from 'react';
import { supabaseService } from '@/services/supabase.service';
import { useFriendsStore } from '@/stores/friends.store';
import { useAuthSession } from '@/hooks/useAuthSession';
import type { UserProfile, UserStats } from '@/types/user.types';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface UsePublicProfileResult {
  profile: UserProfile | null;
  stats: UserStats | null;
  loading: boolean;
  error: ErrorKey | null;
  isSelf: boolean;
  sendFriendRequest: () => Promise<void>;
  /** A request to this player is pending. */
  requestSent: boolean;
  isFriend: boolean;
  requestLoading: boolean;
  requestError: ErrorKey | null;
}

export function usePublicProfile(userId: string): UsePublicProfileResult {
  const { session } = useAuthSession();
  const sendRequestById = useFriendsStore((s) => s.sendRequestById);
  const requestSent = useFriendsStore((s) => s.sentRequests.some((r) => r.profile.id === userId));
  const isFriend = useFriendsStore((s) => s.friends.some((f) => f.profile.id === userId));

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorKey | null>(null);

  const [requestLoading, setRequestLoading] = useState(false);
  const [requestError, setRequestError] = useState<ErrorKey | null>(null);

  const isSelf = session?.userId === userId;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    async function load(): Promise<void> {
      try {
        const [fetchedProfile, fetchedStats] = await Promise.all([
          supabaseService.profile.getProfile(userId),
          supabaseService.stats.getUserStats(userId),
        ]);
        if (cancelled) return;
        setProfile(fetchedProfile);
        setStats(fetchedStats);
      } catch (err) {
        if (cancelled) return;
        setError(errorKeyOf(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [userId]);

  const sendFriendRequest = useCallback(async (): Promise<void> => {
    if (!session?.userId || isSelf || requestSent) return;
    setRequestLoading(true);
    setRequestError(null);
    try {
      await sendRequestById(session.userId, userId);
    } catch (err) {
      setRequestError(errorKeyOf(err, { friends: true }));
    } finally {
      setRequestLoading(false);
    }
  }, [session?.userId, userId, isSelf, requestSent, sendRequestById]);

  return {
    profile,
    stats,
    loading,
    error,
    isSelf,
    sendFriendRequest,
    requestSent,
    isFriend,
    requestLoading,
    requestError,
  };
}
