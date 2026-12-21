// useTestBrain.ts — wires the AI Laboratory's "Test Brain" mini-match to the
// engine. The logic on the canvas plays Blue (X) through the stateless
// `execute_ast_turn` IPC command; a built-in agent plays Red (O) through an
// ordinary agent session, opened for the run and always closed after it.
//
// The loop itself is pure and lives in utils/testBrainMatch.ts; this hook only
// supplies the movers, the pacing and the React state. The canvas is compiled
// with the same helper "Play against this model" uses, so an unnamed brain is
// testable here too.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameState } from '@ultimate-tricki/types';
import { initGame } from '@ultimate-tricki/game-core';
import { agentService } from '@/services/native/agent.service';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { compileForTestPlay } from '@/hooks/useTestPlay';
import { serializeIr } from '@/utils/aiModelHash';
import { runTestMatch } from '@/utils/testBrainMatch';
import { errorKeyOf } from '@/utils/errorMessage';
import { issueText } from '@/utils/aiBuilderIssues';
import type { LabMatchStatus } from '@/components/builder/LabMiniMatch';

/** Delay between moves, so the match is watchable rather than instant. */
const MOVE_DELAY_MS = 250;
/** Soft per-move budget handed to both sides. */
const MOVE_DEADLINE_MS = 2_000;
/** The opponent the canvas logic is tested against. */
const OPPONENT_AGENT_ID = 'builtin.flat_mc.easy';

export interface TestBrain {
  game: GameState;
  status: LabMatchStatus;
  moveNumber: number;
  result: string | null;
  /** Why "Test Brain" is unavailable (first compile error); null when it is available. */
  disabledReason: string | null;
  start: () => void;
  stop: () => void;
}

export function useTestBrain(): TestBrain {
  const { t } = useTranslation();
  const nodes = useAiBuilderStore((s) => s.nodes);
  const edges = useAiBuilderStore((s) => s.edges);
  const modelName = useAiBuilderStore((s) => s.modelName);

  const [game, setGame] = useState<GameState>(initGame);
  const [status, setStatus] = useState<LabMatchStatus>('idle');
  const [moveNumber, setMoveNumber] = useState(0);
  const [result, setResult] = useState<string | null>(null);

  // Bumped to invalidate any in-flight run: the loop re-checks it around every
  // await, so a stop (or an unmount) abandons the match instead of writing
  // stale state to an unmounted component.
  const runIdRef = useRef(0);
  useEffect(() => () => void (runIdRef.current += 1), []);

  const compiled = useMemo(() => compileForTestPlay({ nodes, edges }, modelName), [nodes, edges, modelName]);
  const disabledReason = compiled.ok
    ? null
    : (compiled.errors[0] ? issueText(t, compiled.errors[0]) : t('builder.issues.fixToTest'));

  const stop = useCallback(() => {
    runIdRef.current += 1;
    setStatus((current) => {
      if (current !== 'running') return current;
      setResult(t('builder.lab.stopped'));
      return 'finished';
    });
  }, [t]);

  const start = useCallback(() => {
    if (!compiled.ok) return;
    const irJson = serializeIr(compiled.ir);
    const runId = (runIdRef.current += 1);
    const cancelled = (): boolean => runIdRef.current !== runId;

    setGame(initGame());
    setMoveNumber(0);
    setResult(null);
    setStatus('running');

    void (async () => {
      let sessionId: string | null = null;
      try {
        sessionId = await agentService.startSession(OPPONENT_AGENT_ID);
        const opponentSession = sessionId;
        const outcome = await runTestMatch(
          {
            brain: (state) => agentService.executeAstTurn(irJson, state, MOVE_DEADLINE_MS),
            opponent: (state) => agentService.requestMove(opponentSession, state, MOVE_DEADLINE_MS),
          },
          {
            onMove: (state, played) => {
              setGame(state);
              setMoveNumber(played);
            },
            cancelled,
            pause: () => new Promise((resolve) => setTimeout(resolve, MOVE_DELAY_MS)),
          },
        );
        if (outcome.kind === 'cancelled') return;
        setResult(t(outcome.key));
        setStatus('finished');
      } catch (err: unknown) {
        if (cancelled()) return;
        console.error('[useTestBrain] match failed:', err);
        setResult(t(errorKeyOf(err)));
        setStatus('finished');
      } finally {
        if (sessionId !== null) void agentService.stopSession(sessionId);
      }
    })();
  }, [compiled, t]);

  return { game, status, moveNumber, result, disabledReason, start, stop };
}
