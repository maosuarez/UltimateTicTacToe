import { localizeBotName, type BotDifficulty } from '@ultimate-tricki/game-core';
import type { TFunction } from 'i18next';

const DIFFICULTY_KEYS: Record<BotDifficulty, string> = {
  easy: 'game.botDifficulty.easy',
  medium: 'game.botDifficulty.medium',
  hard: 'game.botDifficulty.hard',
  expert: 'game.botDifficulty.expert',
};

/**
 * What to show for a player name read from a stored match. The desktop app stores built-in AI opponents as
 * "Flattie (Easy)" (older builds wrote the Spanish words); the difficulty is shown in the language on screen.
 * Any other name, including a custom agent with parentheses, is shown as stored.
 */
export function displayPlayerName(name: string, t: TFunction): string {
  return localizeBotName(name, (difficulty) => t(DIFFICULTY_KEYS[difficulty]));
}
