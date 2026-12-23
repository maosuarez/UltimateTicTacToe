// The built-in bots, with the names and strengths of the desktop ones
// (apps/desktop/src-tauri/src/agents/registry.rs). They run on the phone, offline.
import { botStoredName } from '@ultimate-tricki/game-core';
import type { GameState } from '@ultimate-tricki/types';
import { minimaxMove } from './minimax';
import { monteCarloMove } from './monteCarlo';
import { Position, type BotMove } from './position';
import { Slicer } from './slicer';

export type BotLevel = 'easy' | 'medium' | 'hard';

export const BOTS: ReadonlyArray<{ level: BotLevel; name: string }> = [
  { level: 'easy', name: 'Flattie' },
  { level: 'medium', name: 'Tactician' },
  { level: 'hard', name: 'Strategist' },
];

/** Name kept in match records, the same as desktop's; screens translate the difficulty. */
export function storedBotName(level: BotLevel): string {
  return botStoredName(BOTS.find((b) => b.level === level)!.name, level);
}

/** The next harder bot; null after the hardest. */
export function nextLevel(level: BotLevel): BotLevel | null {
  return BOTS[BOTS.findIndex((b) => b.level === level) + 1]?.level ?? null;
}

const SIMS_PER_MOVE = 50;
const DEPTH = { medium: 3, hard: 5 } as const;
/** 80% of desktop's two-second deadline, which is what its bots spend at most. */
const BUDGET_MS = 1600;

/** The bot's move, or null when the game is over. */
export function chooseBotMove(game: GameState, level: BotLevel, isCancelled?: () => boolean, budgetMs = BUDGET_MS): Promise<BotMove | null> {
  const position = Position.from(game);
  if (position.result() !== null) return Promise.resolve(null);
  const slicer = new Slicer(budgetMs, isCancelled);
  return level === 'easy' ? monteCarloMove(position, SIMS_PER_MOVE, slicer) : minimaxMove(position, DEPTH[level], slicer);
}
