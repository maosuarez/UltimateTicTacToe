import type { Player } from '@ultimate-tricki/types';

/**
 * Server-authoritative clock reference, captured (client-side) at the moment
 * it was received — from a submit_online_move response, a clock_sync
 * broadcast, or get_active_match on resume.
 */
export interface ClockSync {
  syncedAtClientMs: number;
  timeRemainingX: number;
  timeRemainingO: number;
  turn: Player;
  moveCount: number;
}

export interface ReconciledClock {
  timeX: number;
  timeO: number;
}

/**
 * Computes the currently-displayed time banks from the last authoritative
 * clock sync, anchored to client receive time rather than wall-clock
 * comparison — see design.md's client clock reconciliation model ($\Delta t$
 * from the moment of packet arrival, immune to the local OS clock being
 * skewed). Only the side whose turn it was at sync time keeps counting down;
 * the other stays frozen at its synced value. Never returns a negative
 * number — a clock that has run out clamps to 0 and stays there until the
 * next sync.
 */
export function reconcileClock(sync: ClockSync, nowMs: number): ReconciledClock {
  const elapsed = Math.max(0, Math.floor((nowMs - sync.syncedAtClientMs) / 1000));
  const activeRemaining = Math.max(
    0,
    (sync.turn === 'X' ? sync.timeRemainingX : sync.timeRemainingO) - elapsed
  );
  return {
    timeX: sync.turn === 'X' ? activeRemaining : sync.timeRemainingX,
    timeO: sync.turn === 'O' ? activeRemaining : sync.timeRemainingO,
  };
}
