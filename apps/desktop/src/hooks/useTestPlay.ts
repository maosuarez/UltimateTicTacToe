// useTestPlay.ts — "Play against this model": compiles the CURRENT canvas
// (no save needed, unsigned is fine) and starts a single-player game against it.
// The AI session itself is opened by useAIAgent once the game screen mounts
// (same lifecycle as the built-in AIs), so nothing needs cleaning up here.

import { useMemo } from 'react';
import type { ScreenName } from '@ultimate-tricki/types';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import type { BuilderGraph, CompileResult } from '@/types/aiBuilder.types';
import { compileGraphToIr } from '@/utils/aiBuilderCompile';
import { serializeIr } from '@/utils/aiModelHash';

export const UNTITLED_MODEL_NAME = 'Untitled model';
/** initialTime value the game store treats as "no clock". */
export const NO_TIME_LIMIT = 9999;

/** Compiles the canvas for test-play: unsigned, and an empty model name falls back to "Untitled model". */
export function compileForTestPlay(graph: BuilderGraph, modelName: string): CompileResult {
  return compileGraphToIr(graph, { name: modelName.trim() || UNTITLED_MODEL_NAME, signedBy: null });
}

export interface TestPlay {
  /** Serialized IR of the canvas; null while the graph does not compile. */
  irJson: string | null;
  /** Why Play is unavailable (first compile error); null when it is available. */
  disabledReason: string | null;
  play: () => void;
}

export function useTestPlay(navigate: (screen: ScreenName) => void): TestPlay {
  const nodes = useAiBuilderStore((s) => s.nodes);
  const edges = useAiBuilderStore((s) => s.edges);
  const modelName = useAiBuilderStore((s) => s.modelName);
  const startCustomModelGame = useGameStore((s) => s.startCustomModelGame);
  const profile = useUserStore((s) => s.profile);
  const guestName = useUserStore((s) => s.guestName);

  const compiled = useMemo(() => compileForTestPlay({ nodes, edges }, modelName), [nodes, edges, modelName]);
  const irJson = compiled.ok ? serializeIr(compiled.ir) : null;

  const play = (): void => {
    if (!compiled.ok || irJson === null) return;
    startCustomModelGame(profile?.username ?? guestName ?? 'You', compiled.ir.name, irJson, NO_TIME_LIMIT);
    navigate('game');
  };

  return {
    irJson,
    disabledReason: compiled.ok ? null : (compiled.errors[0]?.message ?? 'Fix the issues below to play.'),
    play,
  };
}
