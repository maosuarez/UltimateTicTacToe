import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';

/** Whether the player can go online. A guest gets a session here, the first time they need one. */
export function useGuestSession(): { status: 'loading' | 'failed' | 'ready'; retry: () => void } {
  const missing = useUserStore((s) => s.isGuest && s.session === null) && isSupabaseConfigured();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!missing) return;
    let current = true;
    setFailed(false);
    useUserStore.getState().ensureGuestSession().catch((err: unknown) => {
      console.warn('[auth] guest session failed:', err);
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [missing, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { status: missing ? (failed ? 'failed' : 'loading') : 'ready', retry };
}
