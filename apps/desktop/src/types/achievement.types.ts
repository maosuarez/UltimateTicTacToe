export type AchievementCategory =
  | 'progression'
  | 'skill'
  | 'streak'
  | 'rating'
  | 'social'
  | 'ai'
  | 'sportsmanship'
  | 'lifestyle'
  | 'general';

export interface Achievement {
  id: string;
  emoji: string;
  name: string;
  description: string;
  category: AchievementCategory;
  isHidden: boolean;
}

export interface UserAchievement {
  userId: string;
  achievementId: string;
  unlockedAt: string;
}

export interface AchievementWithStatus extends Achievement {
  unlocked: boolean;
  unlockedAt: string | null;
}
