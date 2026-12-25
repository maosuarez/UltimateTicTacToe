import { useEffect, useMemo, useState } from 'react';
import { supabaseService } from '../services/supabase.service';
import { storageService, type LocalMatchRecord } from '../services/storage.service';
import { useUserStore } from '../stores/userStore';
import { buildHistoryRows, type HistoryRow } from '../utils/historyRows';
import type { ErrorKey } from '../utils/errorMessage';
import { useAsyncData } from './useAsyncData';

interface MatchHistory {
  /** Cloud and phone matches, newest first, each once. */
  rows: HistoryRow[];
  /** Some source has not given its first answer yet, so `rows` may be incomplete. */
  pending: boolean;
  /** The cloud is being asked, for the first time or again. */
  loading: boolean;
  /** Why the cloud matches are missing; the phone's are listed anyway. */
  error: ErrorKey | null;
  retry: () => void;
}

/** The one match list of the app: History and Account read it, so they always agree. `limit` is for a view that shows only the latest. */
export function useMatchHistory(limit?: number): MatchHistory {
  const userId = useUserStore((s) => s.session?.userId ?? null);
  // A guest's matches are only on the phone.
  const hasAccount = useUserStore((s) => s.session !== null && !s.session.isAnonymous);
  const [local, setLocal] = useState<LocalMatchRecord[] | null>(null);
  const remote = useAsyncData(() => supabaseService.matches.getUserMatches(userId!, limit === undefined ? undefined : { limit }), hasAccount, [userId, hasAccount, limit]);

  useEffect(() => {
    let active = true;
    storageService.getMatchHistory().then((l) => { if (active) setLocal(l); }).catch((e: unknown) => {
      console.warn('[history] local read failed:', e);
      if (active) setLocal([]);
    });
    return () => { active = false; };
  }, []);

  const rows = useMemo(() => buildHistoryRows(remote.data, local, userId), [remote.data, local, userId]);
  return { rows, pending: local === null || (remote.loading && remote.data === null), loading: remote.loading, error: remote.error, retry: remote.retry };
}
