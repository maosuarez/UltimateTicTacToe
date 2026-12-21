import { localizeBotName, type BotDifficulty } from '@ultimate-tricki/game-core';
import type { TFunction } from 'i18next';

/** Stored names of the local players who typed nothing: never translated in storage, only on screen. */
export const DEFAULT_NAME_X = 'Player X';
export const DEFAULT_NAME_O = 'Player O';

const DIFFICULTY_KEYS: Record<BotDifficulty, string> = {
  easy: 'bot.easy',
  medium: 'bot.medium',
  hard: 'bot.hard',
  expert: 'bot.expert',
};

/**
 * What to show for a name read from a stored match. Built-in AI opponents are stored as "Flattie (Easy)"
 * (older desktop builds wrote the Spanish words) and show their difficulty in the language on screen.
 * Any other name, a real player's included, is shown as stored.
 */
export function displayPlayerName(name: string, t: TFunction): string {
  return localizeBotName(name, (difficulty) => t(DIFFICULTY_KEYS[difficulty]));
}

/** For matches on this phone: also translates the two default names. */
export function displayLocalName(name: string, t: TFunction): string {
  if (name === DEFAULT_NAME_X) return t('players.defaultX');
  if (name === DEFAULT_NAME_O) return t('players.defaultO');
  return displayPlayerName(name, t);
}
