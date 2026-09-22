// tournamentFrameBuffer.ts — where high-frequency `tournament-move` events land.
//
// A tournament emits a move event every >= 16ms, so events must never go
// through React or Zustand state (that would re-render the app 60 times a
// second). The event listener writes into this plain module-level buffer; the
// FastForwardViewer reads it once per animation frame. The buffer keeps only
// the LATEST frame of each running match ("latest state wins"): frames the
// viewer did not get to (busy or hidden tab) are overwritten, never queued, so
// there is no backlog and nothing here can slow the producer down.

import type { TournamentMoveEvent } from '@ultimate-tricki/types';

export interface FrameBuffer {
  push(frame: TournamentMoveEvent): void;
  /** The newest frame pushed for `matchId`, or null. Reading does not consume it. */
  latest(matchId: string): TournamentMoveEvent | null;
  /** Forget a match (e.g. once it ended). */
  drop(matchId: string): void;
  clear(): void;
}

export function createFrameBuffer(): FrameBuffer {
  const frames = new Map<string, TournamentMoveEvent>();
  return {
    push(frame) {
      const current = frames.get(frame.matchId);
      // Events of one match arrive in order; ignore a stale one defensively.
      if (current !== undefined && frame.moveNumber < current.moveNumber) return;
      frames.set(frame.matchId, frame);
    },
    latest: (matchId) => frames.get(matchId) ?? null,
    drop: (matchId) => void frames.delete(matchId),
    clear: () => frames.clear(),
  };
}

export const tournamentFrameBuffer: FrameBuffer = createFrameBuffer();
