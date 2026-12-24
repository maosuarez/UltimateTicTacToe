// Achievements the server has just given, for the notice after a match.
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { useAchievementStore } from '@/stores/achievement.store';
import { useUserStore } from '@/stores/userStore';
import { supabaseService, isSupabaseConfigured } from '@/services/supabase.service';

interface AchievementNewsStore {
  /** What this account already had: `null` until the first answer, which is never news. */
  known: { userId: string; ids: string[] } | null;
  /** Ids to announce, oldest first. */
  earned: string[];

  /** Asks what the account has now; anything new since the last time is announced. */
  check: () => Promise<void>;
  dismiss: () => void;
}

export const useAchievementNewsStore = create<AchievementNewsStore>()(
  devtools(
    (set, get) => ({
      known: null,
      earned: [],

      check: async () => {
        const { session } = useUserStore.getState();
        if (!session || session.isAnonymous || !isSupabaseConfigured()) return set({ known: null, earned: [] });
        const { userId } = session;
        try {
          const ids = (await supabaseService.achievements.getUserUnlocked(userId)).map((u) => u.achievementId);
          if (useUserStore.getState().session?.userId !== userId) return;
          const { known, earned } = get();
          const before = known?.userId === userId ? known.ids : ids;
          const news = ids.filter((id) => !before.includes(id));
          set({ known: { userId, ids }, earned: known?.userId === userId ? [...earned, ...news] : [] });
          if (news.length > 0) void useAchievementStore.getState().fetchAchievements(userId);
        } catch (err) {
          console.warn('[achievements] check failed:', err);
        }
      },

      dismiss: () => set({ earned: [] }),
    }),
    { name: 'AchievementNewsStore' }
  )
);
