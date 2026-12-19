import { useEffect, useRef } from 'react';
import type { RemoteMatch } from '@/types/match.types';
import { waitForStoredMatch } from '@ultimate-tricki/game-core';
import { supabaseService } from '@/services/supabase.service';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';

/** Waits for the server to archive an authoritative match; null when it never shows up. */
export function awaitStoredMatch(matchId: string): Promise<RemoteMatch | null> {
  return waitForStoredMatch(() => supabaseService.matches.findMatch(matchId));
}

/**
 * Refreshes profile, recent matches and ranking once the server has stored an
 * authoritative online match, for every ending. The match id is remembered
 * while it is active because the winner clears it before the result shows.
 */
export function useStoredMatchRefresh(): void {
  const activeMatchId = useNetworkStore((s) => s.activeMatchId);
  const gameWinner = useGameStore((s) => s.gameWinner);
  const mode = useGameStore((s) => s.mode);
  const matchIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (activeMatchId) matchIdRef.current = activeMatchId;
    else if (useGameStore.getState().gameWinner === null) matchIdRef.current = null;
  }, [activeMatchId]);

  useEffect(() => {
    const matchId = matchIdRef.current;
    if (mode !== 'online' || gameWinner === null || matchId === null) return;
    matchIdRef.current = null;
    // Refresh even when the wait gave up: the rating may be stored regardless.
    void awaitStoredMatch(matchId).finally(() => {
      const { session, isGuest, refreshAfterMatch } = useUserStore.getState();
      if (session && !isGuest) void refreshAfterMatch(session.userId);
    });
  }, [mode, gameWinner]);
}
