// useReplays.ts — Fetches match history for the current authenticated user.

import { useEffect, useCallback, useState } from 'react';
import { useUserStore } from '@/stores/userStore';
import { supabaseService } from '@/services/supabase.service';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import type { RemoteMatch } from '@/types/match.types';

interface UseReplaysResult {
  replays: RemoteMatch[];
  loading: boolean;
  error: ErrorKey | null;
  refresh: () => void;
}

export function useReplays(): UseReplaysResult {
  const session = useUserStore((s) => s.session);
  const [replays, setReplays] = useState<RemoteMatch[]>([]);
  const [loading, setLoading] = useState(Boolean(session?.userId)); // avoids a flash of the empty state
  const [error, setError]     = useState<ErrorKey | null>(null);
  const [tick, setTick]       = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!session?.userId) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    supabaseService.matches.getUserMatches(session.userId, { limit: 50 }).then((data) => {
      if (!cancelled) {
        setReplays(data);
        setLoading(false);
      }
    }).catch((err: unknown) => {
      if (!cancelled) {
        console.error('[useReplays] load failed:', err);
        setError(errorKeyOf(err));
        setLoading(false);
      }
    });

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.userId, tick]);

  return { replays, loading, error, refresh };
}
