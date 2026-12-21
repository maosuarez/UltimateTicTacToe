import { localizeBotName, type BotDifficulty } from '@ultimate-tricki/game-core';
import type { TFunction } from 'i18next';

/** What a side is called when nobody gave it a name; stored as it is and translated where shown. */
export const DEFAULT_PLAYER_NAME = 'Player 1';

/** Names the app itself stores for a side nobody named; no account can carry them (usernames have no spaces). */
export const SECOND_PLAYER_NAME = 'Player 2';

const PLACEHOLDER_KEYS: Record<string, string> = {
  [DEFAULT_PLAYER_NAME]: 'game.player1',
  [SECOND_PLAYER_NAME]: 'game.player2',
  'Player X': 'game.playerX',
  'Player O': 'game.playerO',
};

const DIFFICULTY_KEYS: Record<BotDifficulty, string> = {
  easy: 'create.diff.easy',
  medium: 'create.diff.med',
  hard: 'create.diff.hard',
  expert: 'create.diff.expert',
};

/**
 * What to show for a name read from a match or the game store. Built-in AI opponents carry their difficulty in
 * the stored name ("Flattie (Easy)", or the Spanish words older builds wrote); it is shown in the language on screen.
 * Any other name, including custom agents with parentheses, is shown as stored.
 */
export function displayPlayerName(name: string, t: TFunction): string {
  const placeholder = PLACEHOLDER_KEYS[name];
  if (placeholder) return t(placeholder);
  return localizeBotName(name, (difficulty) => t(DIFFICULTY_KEYS[difficulty]));
}
