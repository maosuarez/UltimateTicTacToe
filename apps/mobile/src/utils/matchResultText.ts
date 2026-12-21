// The one place that turns a stored match into the words History and Account show.
// Victory/Defeat only when the viewer's side is known; otherwise the winner is named.
// It answers with a label code; `resultLabelText` writes it in the language on screen.
import type { TFunction } from 'i18next';
import type { Player } from '@ultimate-tricki/types';
import { displayPlayerName } from './playerName';

export type ResultTone = 'win' | 'loss' | 'draw' | 'neutral';

export type ResultLabel =
  | { kind: 'draw' | 'abandoned' | 'victory' | 'defeat' }
  | { kind: 'won'; side: Player; name: string };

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
  label: ResultLabel;
  tone: ResultTone;
}

/** The side of `viewerId` in a stored match, null when they were not in it. */
export function sideOf(viewerId: string | null, playerXId: string | null, playerOId: string | null): Player | null {
  if (viewerId === null) return null;
  return viewerId === playerXId ? 'X' : viewerId === playerOId ? 'O' : null;
}

export function matchResultText({ result, mode, side, nameX, nameO }: ResultTextInput): ResultText {
  if (result === 'draw') return { label: { kind: 'draw' }, tone: 'draw' };
  if (result === 'abandoned') return { label: { kind: 'abandoned' }, tone: 'neutral' };
  const winner: Player = result === 'x_wins' ? 'X' : 'O';
  if (mode !== 'local' && side !== null) {
    return winner === side ? { label: { kind: 'victory' }, tone: 'win' } : { label: { kind: 'defeat' }, tone: 'loss' };
  }
  return { label: { kind: 'won', side: winner, name: winner === 'X' ? nameX : nameO }, tone: 'neutral' };
}

/** `showName` writes a name as it should read on screen (default: bots localized). */
export function resultLabelText(label: ResultLabel, t: TFunction, showName: (name: string) => string = (n) => displayPlayerName(n, t)): string {
  if (label.kind === 'won') return t('result.won', { side: label.side, name: showName(label.name) });
  return t(`result.${label.kind}`);
}
