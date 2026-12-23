import type { Player } from '@ultimate-tricki/types';
import { MARK_COLORS } from '../theme/markColors';

export interface GamePrefs {
  /** A short vibration with each move. */
  vibrate: boolean;
  /** A move needs a second tap on the same cell. */
  confirmMoves: boolean;
  /** Resigning asks first. */
  confirmResign: boolean;
  highlightLastMove: boolean;
  /** Fewer animations, even when the phone does not ask for it. */
  reduceMotion: boolean;
  colorX: string;
  colorO: string;
}

/** What a phone starts with. */
export const DEFAULT_GAME_PREFS: GamePrefs = {
  vibrate: true,
  confirmMoves: false,
  confirmResign: true,
  highlightLastMove: true,
  reduceMotion: false,
  colorX: MARK_COLORS.X.blue,
  colorO: MARK_COLORS.O.red,
};

const FLAGS = ['vibrate', 'confirmMoves', 'confirmResign', 'highlightLastMove', 'reduceMotion'] as const;

/** The stored choices that can be used; the rest keep their default. */
export function parseGamePrefs(raw: unknown): Partial<GamePrefs> {
  if (raw === null || typeof raw !== 'object') return {};
  const stored = raw as Record<string, unknown>;
  const prefs: Partial<GamePrefs> = {};
  for (const key of FLAGS) {
    const value = stored[key];
    if (typeof value === 'boolean') prefs[key] = value;
  }
  const color = (value: unknown, side: Player): string | undefined => Object.values<string>(MARK_COLORS[side]).find((c) => c === value);
  const [colorX, colorO] = [color(stored.colorX, 'X'), color(stored.colorO, 'O')];
  if (colorX) prefs.colorX = colorX;
  if (colorO) prefs.colorO = colorO;
  return prefs;
}
