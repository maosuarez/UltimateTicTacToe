// usePublicProfile.ts — Loads a user profile and their stats by userId.
// Used when viewing another player's public profile page.

import { useState, useEffect, useCallback } from 'react';
import { supabaseService } from '@/services/supabase.service';
import { useFriendsStore } from '@/stores/friends.store';
import { useUserStore } from '@/stores/userStore';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import type { UserProfile, UserStats } from '@/types/user.types';

interface UsePublicProfileResult {
  profile: UserProfile | null;
  stats: UserStats | null;
  loading: boolean;
  /** The profile itself could not be loaded. */
  error: ErrorKey | null;
  /** Only the stats failed: the profile is shown, the stats as failed. */
  statsError: ErrorKey | null;
  reload: () => void;
  retryStats: () => void;
  isSelf: boolean;
  sendFriendRequest: () => Promise<void>;
  requestSent: boolean;
  requestLoading: boolean;
  requestError: ErrorKey | null;
}

export function usePublicProfile(userId: string): UsePublicProfileResult {
  const session = useUserStore((s) => s.session);
  const { sendRequestById } = useFriendsStore();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [statsError, setStatsError] = useState<ErrorKey | null>(null);
  const [tick, setTick] = useState(0);

  const [requestSent, setRequestSent] = useState(false);
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestError, setRequestError] = useState<ErrorKey | null>(null);

  const isSelf = session?.userId === userId;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setStatsError(null);

    async function load(): Promise<void> {
      // Settled apart: failing stats must not hide a profile that did load.
      const [fetchedProfile, fetchedStats] = await Promise.allSettled([
        supabaseService.profile.getProfile(userId),
        supabaseService.stats.getUserStats(userId),
      ]);
      if (cancelled) return;
      if (fetchedProfile.status === 'rejected') {
        console.error('[usePublicProfile] profile failed:', fetchedProfile.reason);
        setProfile(null);
        setError(errorKeyOf(fetchedProfile.reason));
      } else {
        setProfile(fetchedProfile.value);
      }
      if (fetchedStats.status === 'rejected') {
        console.error('[usePublicProfile] stats failed:', fetchedStats.reason);
        setStats(null);
        setStatsError(errorKeyOf(fetchedStats.reason));
      } else {
        setStats(fetchedStats.value);
      }
      setLoading(false);
    }

    void load();
    return () => { cancelled = true; };
  }, [userId, tick]);

  const retryStats = useCallback((): void => {
    setStatsError(null);
    supabaseService.stats.getUserStats(userId).then(setStats).catch((err: unknown) => {
      console.error('[usePublicProfile] stats failed:', err);
      setStatsError(errorKeyOf(err));
    });
  }, [userId]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const sendFriendRequest = useCallback(async (): Promise<void> => {
    if (!session?.userId || isSelf || requestSent) return;
    setRequestLoading(true);
    setRequestError(null);
    try {
      await sendRequestById(session.userId, userId);
      setRequestSent(true);
    } catch (err) {
      console.error('[usePublicProfile] friend request failed:', err);
      setRequestError(errorKeyOf(err));
    } finally {
      setRequestLoading(false);
    }
  }, [session?.userId, userId, isSelf, requestSent, sendRequestById]);

  return {
    profile,
    stats,
    loading,
    error,
    statsError,
    reload,
    retryStats,
    isSelf,
    sendFriendRequest,
    requestSent,
    requestLoading,
    requestError,
  };
}
