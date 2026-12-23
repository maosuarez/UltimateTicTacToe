import type { AchievementWithStatus } from '../types/achievement.types';
import type { UserStats } from '../types/user.types';

export interface Progress { done: number; goal: number }

/** How far a locked achievement is; null when nothing stored counts it. */
export function achievementProgress(id: string, stats: UserStats | null, rating: number | null): Progress | null {
  const of = (done: number | null | undefined, goal: number): Progress | null => (done == null ? null : { done: Math.min(done, goal), goal });
  switch (id) {
    case 'centurion': return of(stats?.totalMatches, 100);
    case 'on_fire': return of(stats?.winStreak, 5);
    case 'undefeated': return of(stats?.winStreak, 10);
    case 'grandmaster': return of(rating, 2000);
    default: return null;
  }
}

/** Earned ones first, oldest to newest, then the locked ones, the closest first. */
export function orderAchievements(list: readonly AchievementWithStatus[], share: (id: string) => number): AchievementWithStatus[] {
  const earned = list.filter((a) => a.unlocked).sort((a, b) => Date.parse(a.unlockedAt ?? '') - Date.parse(b.unlockedAt ?? ''));
  const hiddenLast = (a: AchievementWithStatus): number => (a.isHidden ? -1 : share(a.id));
  const locked = list.filter((a) => !a.unlocked).sort((a, b) => hiddenLast(b) - hiddenLast(a));
  return [...earned, ...locked];
}
