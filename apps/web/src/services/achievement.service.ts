// achievement.service.ts — Reads achievements. The server awards them when a match is stored.

import type { AchievementWithStatus, UserAchievement } from '@/types/achievement.types';
import { supabaseService } from '@/services/supabase.service';

export const achievementService = {
  async getAll(userId: string): Promise<AchievementWithStatus[]> {
    return supabaseService.achievements.getAll(userId);
  },

  async getUserUnlocked(userId: string): Promise<UserAchievement[]> {
    return supabaseService.achievements.getUserUnlocked(userId);
  },
};
