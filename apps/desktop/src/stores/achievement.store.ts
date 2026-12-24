// achievement.store.ts — Zustand store for achievements.
// Delegates all Supabase access to achievementService.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { AchievementWithStatus } from '@/types/achievement.types';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import { achievementService } from '@/services/achievement.service';

interface AchievementStore {
  achievements: AchievementWithStatus[];
  loading: boolean;
  error: ErrorKey | null;

  fetchAchievements: (userId: string) => Promise<void>;
}

export const useAchievementStore = create<AchievementStore>()(
  devtools(
    (set) => ({
      achievements: [],
      loading: false,
      error: null,

      fetchAchievements: async (userId) => {
        set({ loading: true, error: null });
        try {
          const achievements = await achievementService.getAll(userId);
          set({ achievements, loading: false });
        } catch (err) {
          console.error('[achievement.store] fetchAchievements failed:', err);
          set({ loading: false, error: errorKeyOf(err) });
        }
      },
    }),
    { name: 'AchievementStore' }
  )
);
