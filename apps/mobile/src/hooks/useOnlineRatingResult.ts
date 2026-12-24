// What the server stored for the viewer's rating once an online match ends,
// for the result view. Reads the stored match once through waitForStoredMatch;
// an answer for a match that is no longer the one shown is dropped.
import { useEffect, useRef, useState } from 'react';
import { isRatedMatch, ratingResultFor, waitForStoredMatch, type RatingResult } from '@ultimate-tricki/game-core';
import { supabaseService } from '../services/supabase.service';
import { useAchievementNewsStore } from '../stores/achievementNews.store';
import { useGameStore } from '../stores/gameStore';
import { useNetworkStore } from '../stores/network.store';
import { readMyRating } from './readMyRating';

export function useOnlineRatingResult(): RatingResult | null {
  const activeMatchId = useNetworkStore((s) => s.activeMatchId);
  const gameWinner = useGameStore((s) => s.gameWinner);
  const mode = useGameStore((s) => s.mode);
  const [result, setResult] = useState<RatingResult | null>(null);
  // The winner clears the match id before the result shows, so it is remembered here.
  const matchIdRef = useRef<string | null>(null);
  const shownRef = useRef<string | null>(null);

  useEffect(() => {
    if (activeMatchId) matchIdRef.current = activeMatchId;
    else if (useGameStore.getState().gameWinner === null) matchIdRef.current = null;
  }, [activeMatchId]);

  useEffect(() => {
    shownRef.current = null;
    if (gameWinner === null) {
      setResult(null);
      return;
    }
    const matchId = matchIdRef.current;
    const { wasAuthoritative, mySide } = useNetworkStore.getState();
    // The server keeps no match in which one of the players never moved.
    const played = useGameStore.getState().game.history.length >= 2;
    if (mode !== 'online' || !played || (matchId === null && !wasAuthoritative)) return setResult({ status: 'unrated' });
    if (matchId === null) return setResult({ status: 'unavailable' });
    matchIdRef.current = null;
    shownRef.current = matchId;
    setResult({ status: 'waiting' });
    void (async () => {
      const match = await waitForStoredMatch(() => supabaseService.matches.findMatch(matchId));
      void useAchievementNewsStore.getState().check();
      const rating = match !== null && isRatedMatch(match) ? await readMyRating() : null;
      if (shownRef.current !== matchId) return;
      setResult(match === null || mySide === null ? { status: 'unavailable' } : ratingResultFor(match, mySide, rating));
    })();
  }, [mode, gameWinner]);

  return result;
}
