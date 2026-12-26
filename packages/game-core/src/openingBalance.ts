// Who plays X, and so moves first. It is drawn for every match, but whoever has
// opened more often is less likely to open again: runs happen, and the totals stay even.
import type { Player } from '@ultimate-tricki/types';

/** Matches opened (as X) minus matches answered (as O). */
export type OpeningBalance = number;

/** With this many openings more, or fewer, than answers the draw is already decided. */
export const MAX_OPENING_LEAD = 3;

const clamp = (balance: number): number => Math.max(-MAX_OPENING_LEAD, Math.min(MAX_OPENING_LEAD, balance));

/** Draws the side of a player with this balance: even at 0, and more likely the one they have had less. */
export function drawSide(balance: OpeningBalance, random: () => number = Math.random): Player {
  return random() < 0.5 - clamp(balance) / (2 * MAX_OPENING_LEAD) ? 'X' : 'O';
}

/**
 * Draws the host's side in a room, looking at both players. `joiner` is the balance as it came in the
 * joiner's message: older versions send none and always play O, so there the host is X.
 */
export function drawHostSide(host: OpeningBalance, joiner: unknown, random: () => number = Math.random): Player {
  if (typeof joiner !== 'number' || !Number.isFinite(joiner)) return 'X';
  return drawSide((clamp(host) - clamp(joiner)) / 2, random);
}

/** The balance after a match with this side. */
export function countOpening(balance: OpeningBalance, side: Player): OpeningBalance {
  return balance + (side === 'X' ? 1 : -1);
}
