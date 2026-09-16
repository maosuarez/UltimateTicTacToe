// api.types.ts — shared API/response types for Supabase interactions

import type { UserProfile, UserStats } from '@/types/user.types';

export interface RankingEntry {
  profile: UserProfile;
  stats: UserStats;
  rank: number;
}
