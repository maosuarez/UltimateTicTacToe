// useTestPlay.ts — "Play against this model": compiles the CURRENT canvas
// (no save needed, unsigned is fine) and starts a single-player game against it.
// The AI session itself is opened by useAIAgent once the game screen mounts
// (same lifecycle as the built-in AIs), so nothing needs cleaning up here.

import { useMemo } from 'react';
import i18n from '@/services/i18n';
import { useTranslation } from 'react-i18next';
import { UNLIMITED } from '@ultimate-tricki/game-core';
import type { ScreenName } from '@ultimate-tricki/types';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import type { BuilderGraph, CompileResult } from '@/types/aiBuilder.types';
import { compileGraphToIr } from '@/utils/aiBuilderCompile';
import { issueText } from '@/utils/aiBuilderIssues';
import { serializeIr } from '@/utils/aiModelHash';

/** Compiles the canvas for test-play: unsigned, and an empty model name falls back to "Untitled model". */
export function compileForTestPlay(graph: BuilderGraph, modelName: string): CompileResult {
  return compileGraphToIr(graph, { name: modelName.trim() || i18n.t('builder.untitledModel'), signedBy: null });
}

export interface TestPlay {
  /** Serialized IR of the canvas; null while the graph does not compile. */
  irJson: string | null;
  /** Why Play is unavailable (first compile error); null when it is available. */
  disabledReason: string | null;
  play: () => void;
}

export function useTestPlay(navigate: (screen: ScreenName) => void): TestPlay {
  const { t } = useTranslation();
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
    startCustomModelGame(profile?.username ?? guestName ?? t('game.youName'), compiled.ir.name, irJson, UNLIMITED);
    navigate('game');
  };

  return {
    irJson,
    disabledReason: compiled.ok ? null : (compiled.errors[0] ? issueText(t, compiled.errors[0]) : t('builder.issues.fixToPlay')),
    play,
  };
}
