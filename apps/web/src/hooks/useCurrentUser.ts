// useCurrentUser.ts — Loads the signed-in user's profile, stats, recent matches,
// and global ranking for the own-profile view.
// Adapted from apps/desktop/src/hooks/useCurrentUser.ts + stores/userStore.ts:
// desktop keeps session/profile/stats in a dedicated userStore and does its own
// auth-session bootstrapping; web already owns session bootstrapping in
// useAuthSession(), so this hook only layers profile/stats/matches/ranking
// fetching on top of that session — no second session-state model, no
// guest-mode handling (dropped; web's local play flow never needs an account).

import { useEffect, useState } from 'react';
import { useUserStore } from '@/stores/userStore';
import { useAuthSession } from '@/hooks/useAuthSession';
import { supabaseService } from '@/services/supabase.service';
import type { UserProfile, UserStats } from '@/types/user.types';
import type { RankingEntry } from '@/types/api.types';
import type { RemoteMatch } from '@/types/match.types';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface CurrentUserResult {
  profile: UserProfile | null;
  stats: UserStats | null;
  globalRanking: RankingEntry[];
  recentMatches: RemoteMatch[];
  weeklyPlaySeconds: number;
  loading: boolean;
  error: ErrorKey | null;
  /** Only the stats failed: the rest is shown, the stats as failed. */
  statsError: ErrorKey | null;
  retry: () => void;
  /** Global ranking load state, independent from the rest of the data. */
  rankingStatus: 'loading' | 'ready' | 'error';
}

export function useCurrentUser(): CurrentUserResult {
  const { session } = useAuthSession();
  // Re-fetch everything when a match is saved or the profile is edited.
  const profileVersion = useUserStore((s) => s.profileVersion);
  const retry = useUserStore((s) => s.invalidateProfile);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [globalRanking, setGlobalRanking] = useState<RankingEntry[]>([]);
  const [recentMatches, setRecentMatches] = useState<RemoteMatch[]>([]);
  const [weeklyPlaySeconds, setWeeklyPlaySeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [statsError, setStatsError] = useState<ErrorKey | null>(null);
  const [rankingStatus, setRankingStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    if (!session?.userId) {
      setProfile(null);
      setStats(null);
      setRecentMatches([]);
      setWeeklyPlaySeconds(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setStatsError(null);

    void (async () => {
      try {
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        // Settled apart: failing stats must not hide a profile that did load.
        const statsLoad = supabaseService.stats.getUserStats(session.userId).catch((err: unknown) => {
          console.error('[useCurrentUser] stats failed:', err);
          if (!cancelled) setStatsError(errorKeyOf(err));
          return null;
        });
        const [fetchedProfile, fetchedStats, matches, weeklyMatches] = await Promise.all([
          supabaseService.profile.getProfile(session.userId),
          statsLoad,
          supabaseService.matches.getUserMatches(session.userId, { limit: 5 }),
          supabaseService.matches.getUserMatches(session.userId, { fromDate: sevenDaysAgo }),
        ]);
        if (cancelled) return;
        setProfile(fetchedProfile);
        setStats(fetchedStats);
        setRecentMatches(matches);
        const totalWeeklySecs = weeklyMatches.reduce((sum, m) => sum + (m.durationSeconds || 0), 0);
        setWeeklyPlaySeconds(totalWeeklySecs);
      } catch (err) {
        if (cancelled) return;
        setError(errorKeyOf(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session?.userId, profileVersion]);

  useEffect(() => {
    let cancelled = false;
    setRankingStatus('loading');
    supabaseService.stats
      .getGlobalRanking(10)
      .then((ranking) => {
        if (cancelled) return;
        setGlobalRanking(ranking);
        setRankingStatus('ready');
      })
      .catch(() => {
        // Non-critical for the rest of Home; the ranking card shows a retry.
        if (!cancelled) setRankingStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [profileVersion]);

  return { profile, stats, globalRanking, recentMatches, weeklyPlaySeconds, loading, error, statsError, retry, rankingStatus };
}
