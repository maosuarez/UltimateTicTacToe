// useCommunityModels.ts — the "Community Agents" list: every registered
// model, newest first, with the creator's display name. No IR (see
// useCommunityModelDetail for lazily loading one model's exact bytes).

import { useCallback, useEffect, useState } from 'react';
import type { CommunityModel } from '@ultimate-tricki/types';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import { supabaseService } from '@/services/supabase.service';

export type CommunityModelsStatus = 'loading' | 'ready' | 'error';

export function useCommunityModels(): {
  models: CommunityModel[];
  status: CommunityModelsStatus;
  error: ErrorKey | null;
  refresh: () => void;
} {
  const [models, setModels] = useState<CommunityModel[]>([]);
  const [status, setStatus] = useState<CommunityModelsStatus>('loading');
  const [error, setError] = useState<ErrorKey | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setError(null);
    supabaseService.onlineTournaments
      .listCommunityModels()
      .then((list) => {
        if (cancelled) return;
        setModels(list);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error('[useCommunityModels] load failed:', err);
        setError(errorKeyOf(err));
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
    // reloadToken only exists to force a re-fetch from `refresh`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadToken]);

  const refresh = useCallback(() => setReloadToken((t) => t + 1), []);

  return { models, status, error, refresh };
}
