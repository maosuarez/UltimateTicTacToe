// useSaveCompletedMatch.ts
// Persists a completed match (AI or local) to Supabase when gameWinner is set.
// Called once from ViewGame's gameWinner effect — does nothing for guests or
// already-persisted matches (guarded by a ref).

import { useEffect, useRef } from 'react';
import type { Player, MoveHistory } from '@ultimate-tricki/types';
import { botStoredName, type BotDifficulty } from '@ultimate-tricki/game-core';
import type { MatchResult } from '@/types/match.types';
import { useAchievementNewsStore } from '@/stores/achievementNews.store';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import { useMatchStore } from '@/stores/matchStore';
import { supabaseService } from '@/services/supabase.service';
import { matchSeconds } from '@/utils/matchDuration';
import { agentNameFromId } from '@/config/aiAgents';

const TIERS: Record<string, BotDifficulty> = { easy: 'easy', medium: 'medium', hard: 'hard', expert: 'expert' };

/**
 * The name a built-in agent is stored under: "Flattie (Easy)", whatever the language on screen.
 * Screens translate the difficulty when they show it (utils/playerName).
 * Format of the id: 'builtin.flat_mc.<difficulty>' or any '<scope>.<name>.<difficulty>'.
 */
export function agentIdToStoredName(agentId: string): string {
  const name = agentNameFromId(agentId);
  const tier = TIERS[agentId.split('.').pop() ?? ''];
  return tier ? botStoredName(name, tier) : name;
}

function resolveResult(winner: Player | 'draw'): MatchResult {
  if (winner === 'draw') return 'draw';
  if (winner === 'X') return 'x_wins';
  return 'o_wins';
}

export function useSaveCompletedMatch(gameWinner: Player | 'draw' | null): void {
  const { game, playerX, playerO, botSide, aiAgentId, customModelIr, mode } = useGameStore();
  const { session, profile, isGuest, refreshAfterMatch } = useUserStore();
  const agentName = useMatchStore((s) => s.agentName);

  // Guards against double-saves on StrictMode double-invocation or modal re-renders.
  const savedRef = useRef(false);

  useEffect(() => {
    // Reset guard when a new game starts (gameWinner goes back to null).
    if (gameWinner === null) {
      savedRef.current = false;
      return;
    }

    // Already saved for this game end.
    if (savedRef.current) return;

    // Test-play against an AI Builder model is a practice game, not match history.
    if (customModelIr !== null) return;

    // Guests have no Supabase account — skip silently.
    if (isGuest || !session) return;

    // Only persist AI, local, and custom_agent matches here. Online matches are
    // persisted by the server when the room ends.
    if (mode !== 'ai' && mode !== 'local' && mode !== 'custom_agent') return;

    savedRef.current = true;

    const now = new Date().toISOString();
    const span = useGameStore.getState();
    const durationSeconds = matchSeconds(span, Date.now());

    const botName =
      mode === 'ai' && aiAgentId
        ? agentIdToStoredName(aiAgentId)
        : mode === 'custom_agent' && agentName
          ? agentName
          : null;

    // custom_agent matches are stored with mode 'ai' so the existing Supabase
    // schema (which only knows 'ai' | 'local' | 'online') continues to work.
    const persistedMode = mode === 'custom_agent' ? 'ai' : mode;

    // Snapshot the move history now — the store may be reset before the async
    // saveMatch promise resolves.
    const historySnapshot: MoveHistory[] = [...game.history];

    const matchData = {
      id:              crypto.randomUUID(),
      mode:            persistedMode,
      // On a shared device the account is X; against a bot, the side the bot does not play.
      playerXId:       botSide === 'X' ? null : profile?.id ?? null,
      playerOId:       botSide === 'X' ? profile?.id ?? null : null,
      playerXName:     botSide === 'X' ? botName ?? playerX : playerX,
      playerOName:     botSide === 'O' ? botName ?? playerO : playerO,
      result:          resolveResult(gameWinner),
      totalMoves:      game.history.length,
      durationSeconds,
      ratingChangeX:   0,
      ratingChangeO:   0,
      startedAt:       new Date(span.startedAtMs ?? Date.now() - durationSeconds * 1000).toISOString(),
      endedAt:         now,
      createdAt:       now,
    };

    const userId = session.userId;
    supabaseService.matches.saveMatch(matchData).then((saved) => {
      // The match insert trigger has already updated user_stats and rating.
      void refreshAfterMatch(userId);
      // Persist move history so replays work.
      const moveRows = historySnapshot.map((m: MoveHistory, i) => ({
        moveNumber:  i + 1,
        player:      m.by === 'X' ? ('x' as const) : ('o' as const),
        macroRow:    Math.floor(m.sb / 3),
        macroCol:    m.sb % 3,
        microRow:    Math.floor(m.cell / 3),
        microCol:    m.cell % 3,
        // ms since match start (an int4 column — never a wall-clock epoch).
        // Per-move timing isn't tracked, so moves are spread evenly.
        timestampMs: Math.round((durationSeconds * 1000 * (i + 1)) / historySnapshot.length),
      }));
      supabaseService.matches.saveMatchMoves(saved.id, moveRows).then(() => useAchievementNewsStore.getState().check()).catch((err: unknown) => {
        console.error('[useSaveCompletedMatch] Failed to persist moves:', err);
      });
    }).catch((err: unknown) => {
      // Non-fatal — the game UX must not be blocked by a persistence failure.
      console.error('[useSaveCompletedMatch] Failed to persist match:', err);
    });
  }, [gameWinner]); // eslint-disable-line react-hooks/exhaustive-deps
  // Intentional: we only want to react to game end, not to individual field changes.
  // All values read inside are stable at the moment gameWinner becomes non-null.
}
