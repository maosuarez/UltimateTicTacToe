import React from 'react';
import { agentService } from '@/services/native/agent.service';
import type { AgentMove } from '../types/agent';
import type { GameState } from '@ultimate-tricki/types';

/**
 * Owns the session of the AI opponent: a built-in agent (`agentId`) or, when
 * `customIrJson` is set, a model from the AI Builder. The session is opened on
 * mount and stopped on unmount, so leaving the game screen frees it either way.
 */
export function useAIAgent(
  agentId: string | null,
  customIrJson: string | null = null,
): {
  requestMove: ((game: GameState, deadlineMs: number) => Promise<AgentMove>) | null;
  isReady: boolean;
  /** Why the session could not be opened (e.g. Rust rejected the model); null otherwise. */
  startError: string | null;
} {
  const sessionIdRef = React.useRef<string | null>(null);
  const isRequestingRef = React.useRef(false);
  const [isReady, setIsReady] = React.useState(false);
  const [startError, setStartError] = React.useState<string | null>(null);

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
        const message = err instanceof Error ? err.message : String(err);
        console.error('[AI] could not start session:', message);
        setStartError(message);
      });

    return () => {
      cancelled = true;
      if (sessionId) agentService.stopSession(sessionId);
      sessionIdRef.current = null;
      isRequestingRef.current = false;
      setIsReady(false);
      setStartError(null);
    };
  }, [agentId, customIrJson]);

  const requestMove = React.useMemo(() => {
    if (!isReady) return null;

    return (game: GameState, deadlineMs: number): Promise<AgentMove> => {
      const sessionId = sessionIdRef.current;
      if (!sessionId) return Promise.reject(new Error('No active session'));
      if (isRequestingRef.current) return Promise.reject(new Error('Request already in progress'));

      isRequestingRef.current = true;
      return agentService
        .requestMove(sessionId, game, deadlineMs)
        .finally(() => {
          isRequestingRef.current = false;
        });
    };
  }, [isReady]);

  return { requestMove, isReady, startError };
}
