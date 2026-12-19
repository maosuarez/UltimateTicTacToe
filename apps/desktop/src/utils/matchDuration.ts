import { usedSeconds } from '@ultimate-tricki/game-core';
import type { ActiveMatchSnapshot } from '@ultimate-tricki/types';

export interface MatchSpan {
  startedAtMs: number | null;
  /** Set when the game ends; null while it is in progress. */
  endedAtMs: number | null;
}

/** Whole seconds from the real start of the game to its end, or to `nowMs` while it is in progress. 0 when unknown. */
export function matchSeconds({ startedAtMs, endedAtMs }: MatchSpan, nowMs: number): number {
  if (startedAtMs === null) return 0;
  return Math.max(0, Math.round(((endedAtMs ?? nowMs) - startedAtMs) / 1000));
}

/**
 * When a resumed online match started: the time the server measured, or, for a server
 * that does not send it, what the clocks say was used (unlimited games leave nothing to go by).
 */
export function resumedStartMs(snapshot: ActiveMatchSnapshot, nowMs: number): number {
  if (snapshot.elapsedSeconds !== undefined) return nowMs - snapshot.elapsedSeconds * 1000;
  const used = usedSeconds(
    snapshot.timeControl,
    { timeX: snapshot.timeRemainingX, timeO: snapshot.timeRemainingO },
    snapshot.moveCount,
  );
  return nowMs - (used + snapshot.turnElapsedSeconds) * 1000;
}
