// api.types.ts — shared API/response types for Supabase interactions

import type { UserProfile, UserStats } from '@/types/user.types';

export interface RankingEntry {
  profile: UserProfile;
  stats: UserStats;
  rank: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface SupabaseError {
  code: string;
  message: string;
  details: string | null;
  hint: string | null;
}

export type RoomListing = {
  id: string;
  code: string;
  hostName: string;
  /** Account of the host; null in rows without one. */
  hostId: string | null;
  hostElo: number;
  timeControl: 'none' | 'blitz' | 'rapid' | 'custom';
  /** Exact time, e.g. "7+4", when the class label doesn't already say it. */
  exactTime: string | null;
  /** Clock each side starts with, in seconds; null when an old client did not say it. */
  baseSeconds: number | null;
  status: 'waiting' | 'playing' | 'finished';
  createdAt: string;
  isPublic: boolean;
};
