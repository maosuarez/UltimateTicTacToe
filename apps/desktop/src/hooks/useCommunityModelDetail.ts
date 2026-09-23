// useCommunityModelDetail.ts — lazily loads one community model's exact IR
// bytes (needed to show its architecture summary) only when it is inspected.

import { useEffect, useState } from 'react';
import type { CommunityModelDetail } from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';

export type CommunityModelDetailStatus = 'idle' | 'loading' | 'ready' | 'error';

/** `modelHash` null means nothing is being inspected: the hook stays idle. */
export function useCommunityModelDetail(modelHash: string | null): {
  detail: CommunityModelDetail | null;
  status: CommunityModelDetailStatus;
  error: string | null;
} {
  const [detail, setDetail] = useState<CommunityModelDetail | null>(null);
  const [status, setStatus] = useState<CommunityModelDetailStatus>('idle');
  const [error, setError] = useState<string | null>(null);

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
        setError(err instanceof Error ? err.message : String(err));
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [modelHash]);

  return { detail, status, error };
}
