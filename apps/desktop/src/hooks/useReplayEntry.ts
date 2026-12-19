// useReplayEntry.ts — the one place that opens the replay page. Every entry
// point (result window, Home, History, Saved Replays) goes through `openReplay`,
// and a screen change to the page without a match is redirected, so it is never empty.

import { useCallback, useRef, useState } from 'react';
import type { ScreenName } from '@ultimate-tricki/types';
import { useGameStore } from '@/stores/gameStore';
import type { RemoteMatch } from '@/types/match.types';
import type { ReplayRequest } from '@/types/replay.types';
import { finishedGameReplayRequest, storedReplayRequest } from '@/utils/replayRequest';

export function useReplayEntry(screen: ScreenName, navigate: (screen: ScreenName) => void): {
  replay: ReplayRequest | null;
  openReplay: (request: ReplayRequest) => void;
  openStoredReplay: (match: RemoteMatch) => void;
  /** Replays the game in the store, which must have ended. */
  openFinishedReplay: () => void;
  closeReplay: () => void;
  /** Maps the replay page to the replays list when no match was chosen. */
  guardTarget: (target: ScreenName) => ScreenName;
} {
  const [replay, setReplay] = useState<ReplayRequest | null>(null);
  // Read in the same tick as openReplay, before the state commits.
  const current = useRef<ReplayRequest | null>(null);

  const openReplay = (request: ReplayRequest): void => {
    current.current = request;
    setReplay(request);
    navigate('replay');
  };

  const openFinishedReplay = (): void => {
    const g = useGameStore.getState();
    if (g.gameWinner === null) return;
    openReplay(finishedGameReplayRequest({ ...g, history: g.game.history, gameWinner: g.gameWinner }, 'game'));
  };

  const closeReplay = (): void => {
    const from = replay?.from ?? 'replays';
    // A finished game that was torn down meanwhile has nothing to go back to.
    navigate(from === 'game' && useGameStore.getState().gameWinner === null ? 'home' : from);
  };

  const guardTarget = useCallback(
    (target: ScreenName): ScreenName => (target === 'replay' && current.current === null ? 'replays' : target),
    [],
  );

  return {
    replay,
    openReplay,
    openStoredReplay: (match) => openReplay(storedReplayRequest(match, screen)),
    openFinishedReplay,
    closeReplay,
    guardTarget,
  };
}
