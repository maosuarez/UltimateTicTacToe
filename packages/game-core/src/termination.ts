import type { Player, TerminationReason } from '@ultimate-tricki/types';

export interface TerminationResult {
  winner: Player;
  terminationReason: TerminationReason;
}

/**
 * Resolves the winner of a match ended by resignation, timeout or
 * abandonment — the three exogenous terminations (as opposed to a grid
 * decided by the board itself). Pure and deterministic so both apps' stores
 * compute the identical outcome the server-authoritative RPCs already
 * enforced. Abandonment shares resignation's "the survivor wins" semantics —
 * `losingPlayer` is whichever side went silent past the 30s presence grace
 * period.
 */
export function resolveTermination(
  losingPlayer: Player,
  reason: Extract<TerminationReason, 'resignation' | 'timeout' | 'abandonment'>
): TerminationResult {
  return {
    winner: losingPlayer === 'X' ? 'O' : 'X',
    terminationReason: reason,
  };
}
