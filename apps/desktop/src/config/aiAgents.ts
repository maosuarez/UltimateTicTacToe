// aiAgents.ts — Frontend display metadata for the built-in AI agents.
// Mirrors the catalog registered in src-tauri/src/agents/registry.rs; keep
// ids/names in sync when a tier is added there (e.g. an MCTS `expert`).
// This is UI-facing metadata only — the engine's actual capabilities are
// discovered at runtime via the `list_agents` Tauri command.

import type { BotTier } from '@ultimate-tricki/ui/avatars';

export type AIDifficulty = 'easy' | 'med' | 'hard' | 'expert';

export interface AIAgentInfo {
  id: string;
  name: string;
  desc: string;
}

export const AI_AGENTS: Record<Exclude<AIDifficulty, 'expert'>, AIAgentInfo> = {
  easy: { id: 'builtin.flat_mc.easy', name: 'Flattie', desc: 'Flat Monte Carlo · ideal for learning' },
  med: { id: 'builtin.minimax.medium', name: 'Tactician', desc: 'Minimax, 3 moves ahead' },
  hard: { id: 'builtin.minimax.hard', name: 'Strategist', desc: 'Minimax + alpha-beta, 5 moves ahead' },
};

/** Resolves a built-in agent id (e.g. `builtin.minimax.hard`) to its display name. */
export function agentNameFromId(agentId: string | null | undefined): string {
  if (!agentId) return 'AI';
  const entry = Object.values(AI_AGENTS).find((a) => a.id === agentId);
  return entry?.name ?? 'AI';
}

const DIFFICULTY_TO_BOT_TIER: Record<string, BotTier> = {
  easy: 'easy',
  medium: 'med',
  hard: 'hard',
  expert: 'hard',
};

/** Resolves a built-in agent id (e.g. `builtin.minimax.hard`) to the bot avatar tier for `Avatar`. */
export function agentTierFromId(agentId: string | null | undefined): BotTier | undefined {
  if (!agentId) return undefined;
  const difficulty = agentId.split('.').pop() ?? '';
  return DIFFICULTY_TO_BOT_TIER[difficulty];
}
