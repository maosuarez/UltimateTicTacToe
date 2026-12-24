'use client';

// useRanking.ts — Fetches the global ranking and the current user's own entry.

import { useEffect, useCallback, useState } from 'react';
import { useUserStore } from '@/stores/userStore';
import { supabaseService } from '@/services/supabase.service';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import type { RankingEntry } from '@/types/api.types';

interface UseRankingResult {
  entries: RankingEntry[];
  myEntry: RankingEntry | null;
  loading: boolean;
  error: ErrorKey | null;
  refresh: () => void;
}

export function useRanking(): UseRankingResult {
  const session = useUserStore((s) => s.session);
  const isGuest = useUserStore((s) => s.isGuest);
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<ErrorKey | null>(null);
  const [tick, setTick]       = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    supabaseService.stats.getGlobalRanking(50).then((data) => {
      if (!cancelled) {
        setEntries(data);
        setLoading(false);
      }
    }).catch((err: unknown) => {
      if (!cancelled) {
        console.error('[useRanking] load failed:', err);
        setError(errorKeyOf(err));
        setLoading(false);
      }
    });

    return () => { cancelled = true; };
  // tick triggers manual refresh
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  const userId = session?.userId ?? null;
  const listed = userId === null ? null : entries.find((e) => e.profile.id === userId) ?? null;
  const missing = userId !== null && !isGuest && entries.length > 0 && listed === null;
  const [ownEntry, setOwnEntry] = useState<RankingEntry | null>(null);

  // Below the listed players the position has to be asked for.
  useEffect(() => {
    setOwnEntry(null);
    if (!missing || userId === null) return;
    let cancelled = false;
    supabaseService.stats.getRankingEntry(userId)
      .then((entry) => { if (!cancelled) setOwnEntry(entry); })
      .catch((err: unknown) => console.error('[useRanking] own position failed:', err));
    return () => { cancelled = true; };
  }, [missing, userId]);

  const myEntry = listed ?? ownEntry;

  return { entries, myEntry, loading, error, refresh };
}
