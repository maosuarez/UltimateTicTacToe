import type { Player } from '@ultimate-tricki/types';
import { colors, textTone } from '@ultimate-tricki/ui';
import { usePrefsStore } from '../stores/prefsStore';

/** Tones made from the color of a mark. */
export interface PlayerTone {
  main: string;
  /** For letters in that color over a dark surface. */
  text: string;
  /** Cells of the sub-board to play in. */
  cell: string;
  cardFrom: string;
  cardTo: string;
}

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** `color` over the page background, as strong as `share` (0..1). */
function overPage(color: string, share: number): string {
  const page = channels(colors.bg);
  return `#${channels(color).map((c, i) => Math.round(page[i] + (c - page[i]) * share).toString(16).padStart(2, '0')).join('')}`;
}

const made = new Map<string, PlayerTone>();

export function toneOf(color: string): PlayerTone {
  const known = made.get(color);
  if (known) return known;
  const tone: PlayerTone = {
    main: color,
    text: textTone(color, 'dark'),
    cell: `rgba(${channels(color).join(',')},.22)`,
    cardFrom: overPage(color, 0.53),
    cardTo: overPage(color, 0.2),
  };
  made.set(color, tone);
  return tone;
}

/** Tones of each side, in the colors chosen in Profile. */
export function usePlayerTones(): Record<Player, PlayerTone> {
  const x = usePrefsStore((s) => s.colorX);
  const o = usePrefsStore((s) => s.colorO);
  return { X: toneOf(x), O: toneOf(o) };
}
