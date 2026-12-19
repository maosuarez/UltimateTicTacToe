// useCommunityModelDetail.ts — lazily loads one community model's exact IR
// bytes (needed to show its architecture summary) only when it is inspected.

import { useEffect, useState } from 'react';
import type { CommunityModelDetail } from '@ultimate-tricki/types';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import { supabaseService } from '@/services/supabase.service';

export type CommunityModelDetailStatus = 'idle' | 'loading' | 'ready' | 'error';

/** `modelHash` null means nothing is being inspected: the hook stays idle. */
export function useCommunityModelDetail(modelHash: string | null): {
  detail: CommunityModelDetail | null;
  status: CommunityModelDetailStatus;
  error: ErrorKey | null;
  retry: () => void;
} {
  const [detail, setDetail] = useState<CommunityModelDetail | null>(null);
  const [status, setStatus] = useState<CommunityModelDetailStatus>('idle');
  const [reloadToken, setReloadToken] = useState(0);
  const [error, setError] = useState<ErrorKey | null>(null);

  useEffect(() => {
    if (modelHash === null) {
      setDetail(null);
      setStatus('idle');
      setError(null);
      return;
    }
    let cancelled = false;
    setStatus('loading');
    setError(null);
    supabaseService.onlineTournaments
      .getModel(modelHash)
      .then((d) => {
        if (cancelled) return;
        setDetail(d);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error('[useCommunityModelDetail] load failed:', err);
        setError(errorKeyOf(err));
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [modelHash, reloadToken]);

  return { detail, status, error, retry: () => setReloadToken((n) => n + 1) };
}
