import { useEffect, useRef, useState } from 'react';
import type { GameState } from '@ultimate-tricki/types';
import type { AgentFailure } from '@/types/agent.types';
import i18n from '@/services/i18n';
import { useGameStore } from '@/stores/gameStore';
import { toAgentFailure } from '@/utils/pythonAgentError';

type RequestAgentMove = (game: GameState) => Promise<{ sb: number; cell: number }>;

/**
 * Plays the bot side of the current game: asks `requestMove` for a move once per
 * position and applies it. Any failure forfeits the game for the agent, so the
 * game never waits for a move that will not come.
 *
 * Pass `null` while there is no agent ready to play. `requestMove` must be
 * referentially stable.
 */
export function useAgentTurn(requestMove: RequestAgentMove | null): {
  isThinking: boolean;
  error: AgentFailure | null;
} {
  const game = useGameStore((s) => s.game);
  const gameWinner = useGameStore((s) => s.gameWinner);
  const botSide = useGameStore((s) => s.botSide);
  const error = useGameStore((s) => s.agentFailure);

  /** Last position sent to the agent: each one is requested at most once. */
  const requestedRef = useRef<GameState | null>(null);
  const [isThinking, setIsThinking] = useState(false);

  useEffect(() => {
    if (!requestMove || gameWinner !== null || game.turn !== botSide) return;
    if (requestedRef.current === game) return;
    requestedRef.current = game;
    setIsThinking(true);

    // An answer for a position that is no longer on the board (rematch, new
    // game) must neither move nor forfeit.
    const isCurrent = () => useGameStore.getState().game === game;

    requestMove(game)
      .then(({ sb, cell }) => {
        if (!isCurrent()) return;
        const { makeMove, forfeitByAgent } = useGameStore.getState();
        const result = makeMove(sb, cell);
        if (!result.ok && result.reason === 'invalid_move') {
          forfeitByAgent({
            kind: 'invalid_move',
            message: i18n.t('agentFailure.illegalMove', { board: sb + 1, cell: cell + 1 }),
            stderrTail: null,
          });
        }
      })
      .catch((err: unknown) => {
        console.error('[useAgentTurn] Agent move failed:', err);
        if (isCurrent()) useGameStore.getState().forfeitByAgent(toAgentFailure(err));
      })
      .finally(() => {
        if (requestedRef.current === game) setIsThinking(false);
      });
  }, [game, gameWinner, botSide, requestMove]);

  return { isThinking, error };
}
