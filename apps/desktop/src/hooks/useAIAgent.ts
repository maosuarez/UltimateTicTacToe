import React from 'react';
import { agentService } from '@/services/native/agent.service';
import type { AgentMove } from '../types/agent';
import type { GameState } from '@ultimate-tricki/types';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

const MOVE_DEADLINE_MS = 2000;

/**
 * Owns the session of the AI opponent: a built-in agent (`agentId`) or, when
 * `customIrJson` is set, a model from the AI Builder. The session is opened on
 * mount and stopped on unmount, so leaving the game screen frees it either way.
 */
export function useAIAgent(
  agentId: string | null,
  customIrJson: string | null = null,
): {
  requestMove: ((game: GameState) => Promise<AgentMove>) | null;
  isReady: boolean;
  /** Why the session could not be opened (e.g. Rust rejected the model), as an error key; null otherwise. */
  startError: ErrorKey | null;
} {
  const sessionIdRef = React.useRef<string | null>(null);
  const [isReady, setIsReady] = React.useState(false);
  const [startError, setStartError] = React.useState<ErrorKey | null>(null);

  React.useEffect(() => {
    const opening = customIrJson
      ? agentService.startCustomModelSession(customIrJson)
      : agentId
        ? agentService.startSession(agentId)
        : null;
    if (!opening) return;

    let sessionId: string | null = null;
    let cancelled = false;

    opening
      .then((id) => {
        if (cancelled) {
          agentService.stopSession(id);
          return;
        }
        sessionId = id;
        sessionIdRef.current = id;
        setIsReady(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error('[AI] could not start session:', err);
        setStartError(errorKeyOf(err));
      });

    return () => {
      cancelled = true;
      if (sessionId) agentService.stopSession(sessionId);
      sessionIdRef.current = null;
      setIsReady(false);
      setStartError(null);
    };
  }, [agentId, customIrJson]);

  const requestMove = React.useMemo(() => {
    if (!isReady) return null;

    return (game: GameState): Promise<AgentMove> => {
      const sessionId = sessionIdRef.current;
      if (!sessionId) return Promise.reject(new Error('No active session'));
      return agentService.requestMove(sessionId, game, MOVE_DEADLINE_MS);
    };
  }, [isReady]);

  return { requestMove, isReady, startError };
}
