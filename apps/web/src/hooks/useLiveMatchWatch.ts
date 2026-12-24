'use client';

import { useEffect } from 'react';
import { LIVE_MATCH_POLL_MS } from '@ultimate-tricki/game-core';
import { useLiveMatchStore } from '@/stores/liveMatch.store';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';

/** Keeps an eye on whether the account is playing on another device: on returning to the app and every so often. */
export function useLiveMatchWatch(): void {
  const userId = useUserStore((s) => s.session?.userId ?? null);
  const activeMatchId = useNetworkStore((s) => s.activeMatchId);

  useEffect(() => { if (activeMatchId !== null) useLiveMatchStore.getState().remember(activeMatchId); }, [activeMatchId]);

  useEffect(() => {
    if (userId === null) return useLiveMatchStore.getState().setElsewhere(null);
    const check = (): void => { if (document.visibilityState === 'visible') void useLiveMatchStore.getState().refresh(); };
    const timer = setInterval(check, LIVE_MATCH_POLL_MS);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [userId]);
}
