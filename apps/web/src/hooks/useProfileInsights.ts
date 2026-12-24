'use client';

// useProfileInsights.ts — What a profile says beyond its stored numbers: the way
// its rating went and how its owner plays, both read from their latest matches.
import { useMemo } from 'react';
import { ratingHistory, type RatingHistory } from '@ultimate-tricki/game-core';
import type { UserProfile } from '@/types/user.types';
import { supabaseService } from '@/services/supabase.service';
import type { ErrorKey } from '@/utils/errorMessage';
import { playstyle, type Playstyle } from '@/utils/playstyle';
import { useLoad } from './useLoad';

interface ProfileInsights {
  rank: number | null;
  history: RatingHistory | null;
  style: Playstyle | null;
  loading: boolean;
  error: ErrorKey | null;
  retry: () => void;
}

export function useProfileInsights({ id, rating }: Pick<UserProfile, 'id' | 'rating'>): ProfileInsights {
  const { data: matches, loading, error, reload } = useLoad(`matches-${id}`, () => supabaseService.matches.getUserMatches(id, { limit: 100 }));
  const { data: entry } = useLoad(`rank-${id}`, () => supabaseService.stats.getRankingEntry(id));
  return {
    rank: entry?.rank ?? null,
    history: useMemo(() => (matches ? ratingHistory(matches, id, rating) : null), [matches, id, rating]),
    style: useMemo(() => (matches ? playstyle(matches, id) : null), [matches, id]),
    loading,
    error,
    retry: reload,
  };
}
