import { useEffect, useRef } from 'react';
import type { RemoteMatch } from '@/types/match.types';
import { isRatedMatch, ratingResultFor, waitForStoredMatch } from '@ultimate-tricki/game-core';
import type { Player } from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';
import { useAchievementNewsStore } from '@/stores/achievementNews.store';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useRatingResultStore } from '@/stores/ratingResult.store';
import { useUserStore } from '@/stores/userStore';

/** Waits for the server to archive an authoritative match; null when it never shows up. */
function awaitStoredMatch(matchId: string): Promise<RemoteMatch | null> {
  return waitForStoredMatch(() => supabaseService.matches.findMatch(matchId));
}

async function settleRating(matchId: string, side: Player | null): Promise<void> {
  const match = await awaitStoredMatch(matchId);
  void useAchievementNewsStore.getState().check();
  // Refresh even when the wait gave up: the rating may be stored regardless.
  const { session, isGuest, refreshAfterMatch } = useUserStore.getState();
  if (session && !isGuest) await refreshAfterMatch(session.userId).catch(() => undefined);
  const { resolve } = useRatingResultStore.getState();
  if (match === null || side === null) return resolve(matchId, { status: 'unavailable' });
  // A failed refresh leaves the old profile in the store: better no number than a stale one.
  const { profile, error } = useUserStore.getState();
  const rating = isRatedMatch(match) && error === null ? profile?.rating ?? null : null;
  resolve(matchId, ratingResultFor(match, side, rating));
}

/**
 * Refreshes profile, recent matches and ranking once the server has stored an
 * authoritative online match, for every ending, and publishes what the server
 * stored for the result window. The match id is remembered while it is active
 * because the winner clears it before the result shows.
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
    const ratings = useRatingResultStore.getState();
    if (gameWinner === null) return ratings.clear();
    const matchId = matchIdRef.current;
    const { wasAuthoritative, mySide } = useNetworkStore.getState();
    // The server keeps no match in which one of the players never moved.
    const played = useGameStore.getState().game.history.length >= 2;
    // Hot-seat, AI and guest matches never reach the server's rating rules.
    if (mode !== 'online' || !played || (matchId === null && !wasAuthoritative)) return ratings.begin(null, { status: 'unrated' });
    if (matchId === null) return ratings.begin(null, { status: 'unavailable' });
    matchIdRef.current = null;
    ratings.begin(matchId, { status: 'waiting' });
    void settleRating(matchId, mySide);
  }, [mode, gameWinner]);
}
