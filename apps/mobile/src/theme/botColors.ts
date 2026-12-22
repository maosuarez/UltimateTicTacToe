import { colors } from '@ultimate-tricki/ui';
import type { BotLevel } from '../services/ai/bots';

/** Color of each difficulty, wherever a bot is chosen. */
export const LEVEL_COLOR: Record<BotLevel, string> = { easy: colors.green, medium: colors.amber, hard: colors.redHi };
