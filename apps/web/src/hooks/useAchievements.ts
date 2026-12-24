// useAchievements.ts — Fetches achievements for the current authenticated user.
// Adapted from apps/desktop/src/hooks/useAchievements.ts: uses useAuthSession()
// instead of userStore for session identity (web has no userStore).

import { useEffect } from 'react';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useAchievementStore } from '@/stores/achievement.store';
import type { ErrorKey } from '@/utils/errorMessage';
import type { AchievementWithStatus } from '@/types/achievement.types';

interface UseAchievementsResult {
  achievements: AchievementWithStatus[];
  unlocked: number;
  total: number;
  progress: number;
  loading: boolean;
  error: ErrorKey | null;
  retry: () => void;
}

export function useAchievements(): UseAchievementsResult {
  const { session } = useAuthSession();
  const { achievements, loading, error, fetchAchievements } = useAchievementStore();

  useEffect(() => {
    if (session?.userId) {
      void fetchAchievements(session.userId);
    }
  // fetchAchievements is stable (Zustand action reference)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.userId]);

  const unlocked = achievements.filter((a) => a.unlocked).length;
  const total = achievements.length;
  const progress = total > 0 ? Math.round((unlocked / total) * 100) : 0;

  const retry = (): void => { if (session?.userId) void fetchAchievements(session.userId); };

  return { achievements, unlocked, total, progress, loading, error, retry };
}
