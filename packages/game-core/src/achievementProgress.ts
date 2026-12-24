interface CountedStats { totalMatches: number; winStreak: number }
interface OrderedAchievement { id: string; unlocked: boolean; unlockedAt?: string | null; isHidden: boolean }

export interface AchievementProgress { done: number; goal: number }

/** How far a locked achievement is; null when nothing stored counts it. */
export function achievementProgress(id: string, stats: CountedStats | null, rating: number | null): AchievementProgress | null {
  const of = (done: number | null | undefined, goal: number): AchievementProgress | null => (done == null ? null : { done: Math.min(done, goal), goal });
  switch (id) {
    case 'centurion': return of(stats?.totalMatches, 100);
    case 'on_fire': return of(stats?.winStreak, 5);
    case 'undefeated': return of(stats?.winStreak, 10);
    case 'grandmaster': return of(rating, 2000);
    default: return null;
  }
}

/** Earned ones first, oldest to newest, then the locked ones, the closest first. */
export function orderAchievements<A extends OrderedAchievement>(list: readonly A[], share: (id: string) => number): A[] {
  const earned = list.filter((a) => a.unlocked).sort((a, b) => Date.parse(a.unlockedAt ?? '') - Date.parse(b.unlockedAt ?? ''));
  const hiddenLast = (a: A): number => (a.isHidden ? -1 : share(a.id));
  const locked = list.filter((a) => !a.unlocked).sort((a, b) => hiddenLast(b) - hiddenLast(a));
  return [...earned, ...locked];
}
