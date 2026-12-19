// The one place that turns a stored match into the words History and Account show.
// Victory/Defeat only when the viewer's side is known; otherwise the winner is named.
import type { Player } from '@ultimate-tricki/types';

export type ResultTone = 'win' | 'loss' | 'draw' | 'neutral';

export interface ResultTextInput {
  result: 'x_wins' | 'o_wins' | 'draw' | 'abandoned';
  /** 'local' is a two-player game on one phone: nobody is "the" player. */
  mode: string;
  /** The side the viewer played, or null when unknown or not the viewer's match. */
  side: Player | null;
  nameX: string;
  nameO: string;
}

export interface ResultText {
  label: string;
  tone: ResultTone;
}

/** The side of `viewerId` in a stored match, null when they were not in it. */
export function sideOf(viewerId: string | null, playerXId: string | null, playerOId: string | null): Player | null {
  if (viewerId === null) return null;
  return viewerId === playerXId ? 'X' : viewerId === playerOId ? 'O' : null;
}

export function matchResultText({ result, mode, side, nameX, nameO }: ResultTextInput): ResultText {
  if (result === 'draw') return { label: 'Draw', tone: 'draw' };
  if (result === 'abandoned') return { label: 'Abandoned', tone: 'neutral' };
  const winner: Player = result === 'x_wins' ? 'X' : 'O';
  if (mode !== 'local' && side !== null) {
    return winner === side ? { label: 'Victory', tone: 'win' } : { label: 'Defeat', tone: 'loss' };
  }
  return { label: `${winner} (${winner === 'X' ? nameX : nameO}) won`, tone: 'neutral' };
}
