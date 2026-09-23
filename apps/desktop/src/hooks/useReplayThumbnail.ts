// useReplayThumbnail.ts — Final board of a saved match, for its replay card.
// Moves are fetched once per match and cached for the session, so scrolling
// back through the list or remounting it never refetches.

import { useEffect, useState } from 'react';
import type { GameState } from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';
import { reconstructBoardState } from '@ultimate-tricki/game-core';
import { remoteMovesToHistory } from '@/hooks/useReplay';

/** `null` = still loading; `'unavailable'` = no move log or the fetch failed. */
export type ReplayThumbnailState = GameState | 'unavailable' | null;

const cache = new Map<string, Promise<GameState | 'unavailable'>>();

function loadFinalBoard(matchId: string): Promise<GameState | 'unavailable'> {
  let pending = cache.get(matchId);
  if (!pending) {
    pending = supabaseService.matches.getMatchMoves(matchId).then(
      (remote) => {
        const history = remoteMovesToHistory(remote);
        return history.length === 0 ? 'unavailable' : reconstructBoardState(history, history.length - 1);
      },
      () => {
        cache.delete(matchId); // let a later mount retry a transient failure
        return 'unavailable' as const;
      },
    );
    cache.set(matchId, pending);
  }
  return pending;
}

export function useReplayThumbnail(matchId: string): ReplayThumbnailState {
  const [state, setState] = useState<ReplayThumbnailState>(null);
  useEffect(() => {
    let cancelled = false;
    setState(null);
    void loadFinalBoard(matchId).then((board) => {
      if (!cancelled) setState(board);
    });
    return () => { cancelled = true; };
  }, [matchId]);
  return state;
}
