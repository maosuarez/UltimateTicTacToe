// How a built-in AI opponent is stored in a match row (player_x_name / player_o_name).
// Stored names must not depend on the interface language, so new rows use the
// canonical "Flattie (Easy)" form and every app translates the difficulty when
// it shows the name. Rows written by older desktop builds carry the Spanish
// words ("Flattie (Difícil)") and are recognised too.

export type BotDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface ParsedBotName {
  bot: string;
  difficulty: BotDifficulty;
}

const CANONICAL: Record<BotDifficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
};

/** `AI` is what older builds stored when the agent id was unknown. Custom agents and players are never matched. */
const BUILT_IN_BOTS = ['Flattie', 'Tactician', 'Strategist', 'AI'];

// Every difficulty word ever stored: English (canonical and what docs/tests used) and the Spanish labels of older builds.
const WORDS: Record<string, BotDifficulty> = {
  easy: 'easy',
  facil: 'easy',
  fácil: 'easy',
  medium: 'medium',
  medio: 'medium',
  hard: 'hard',
  dificil: 'hard',
  difícil: 'hard',
  expert: 'expert',
  experto: 'expert',
};

const PATTERN = /^(.+) \(([^()]+)\)$/;

export function botStoredName(bot: string, difficulty: BotDifficulty): string {
  return `${bot} (${CANONICAL[difficulty]})`;
}

/** The built-in bot and tier behind a stored name, or null for any other name (custom agents, players, "Alex (pro)"). */
export function parseBotName(name: string): ParsedBotName | null {
  const m = PATTERN.exec(name);
  if (!m || !BUILT_IN_BOTS.includes(m[1])) return null;
  const difficulty = WORDS[m[2].toLowerCase()];
  return difficulty ? { bot: m[1], difficulty } : null;
}

/** Stored name with the difficulty written by `label`; names that are not built-in bots come back untouched. */
export function localizeBotName(name: string, label: (difficulty: BotDifficulty) => string): string {
  const parsed = parseBotName(name);
  return parsed ? `${parsed.bot} (${label(parsed.difficulty)})` : name;
}

/** The canonical stored form of a built-in bot name ("Flattie (Fácil)" → "Flattie (Easy)"); any other name untouched. For apps without translations. */
export function canonicalBotName(name: string): string {
  const parsed = parseBotName(name);
  return parsed ? botStoredName(parsed.bot, parsed.difficulty) : name;
}
