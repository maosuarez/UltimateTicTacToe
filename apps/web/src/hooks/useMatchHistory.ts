// useMatchHistory.ts — Fetches the paginated match history for the current user.
// Adapted from apps/desktop/src/hooks/useMatchHistory.ts: uses useAuthSession()
// instead of userStore for session identity (web has no userStore).

import { useEffect, useCallback, useState } from 'react';
import { useAuthSession } from '@/hooks/useAuthSession';
import { supabaseService } from '@/services/supabase.service';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import type { RemoteMatch, MatchFilter } from '@/types/match.types';

interface UseMatchHistoryResult {
  matches: RemoteMatch[];
  loading: boolean;
  error: ErrorKey | null;
  refresh: () => void;
}

export function useMatchHistory(filters?: MatchFilter): UseMatchHistoryResult {
  const { session } = useAuthSession();
  const [matches, setMatches] = useState<RemoteMatch[]>([]);
  const [loading, setLoading] = useState(Boolean(session?.userId)); // avoids a flash of the empty state
  const [error, setError] = useState<ErrorKey | null>(null);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!session?.userId) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    supabaseService.matches
      .getUserMatches(session.userId, { limit: 100, ...filters })
      .then((data) => {
        if (!cancelled) {
          setMatches(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          console.error('[useMatchHistory] load failed:', err);
          setError(errorKeyOf(err));
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  // filters object reference is intentionally excluded — callers must memoize if needed.
  // tick triggers manual refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.userId, tick]);

  return { matches, loading, error, refresh };
}
