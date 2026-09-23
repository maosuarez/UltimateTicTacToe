// useCommunityModels.ts — the "Community Agents" list: every registered
// model, newest first, with the creator's display name. No IR (see
// useCommunityModelDetail for lazily loading one model's exact bytes).

import { useCallback, useEffect, useState } from 'react';
import type { CommunityModel } from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';

export type CommunityModelsStatus = 'loading' | 'ready' | 'error';

export function useCommunityModels(): {
  models: CommunityModel[];
  status: CommunityModelsStatus;
  error: string | null;
  refresh: () => void;
} {
  const [models, setModels] = useState<CommunityModel[]>([]);
  const [status, setStatus] = useState<CommunityModelsStatus>('loading');
  const [error, setError] = useState<string | null>(null);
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
        setError(err instanceof Error ? err.message : String(err));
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
