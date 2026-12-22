import { useEffect } from 'react';
import { chooseBotMove } from '../services/ai/bots';
import { useGameStore } from '../stores/gameStore';

/** The least a bot takes to answer, so its move can be followed (ai-engine spec: 200 ms). */
const MIN_THINK_MS = 200;

/** Plays the bot's moves in a game against the AI; true while it thinks. The player is always X, as on desktop. */
export function useBotTurn(): boolean {
  const { game, gameWinner, isActive, mode, botLevel, makeMove } = useGameStore();
  const thinking = isActive && mode === 'ai' && botLevel !== null && gameWinner === null && game.turn === 'O';

  useEffect(() => {
    if (!thinking || botLevel === null) return;
    // Leaving, a new game or a rematch drops the move being searched.
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();
    chooseBotMove(game, botLevel, () => cancelled)
      .then((move) => {
        if (cancelled || move === null) return;
        timer = setTimeout(() => makeMove(move.sb, move.cell), Math.max(0, MIN_THINK_MS - (Date.now() - startedAt)));
      })
      .catch((err: unknown) => console.error('[ai] the bot could not move:', err));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [thinking, botLevel, game, makeMove]);

  return thinking;
}
