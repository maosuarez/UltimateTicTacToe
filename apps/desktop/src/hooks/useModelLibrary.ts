// useModelLibrary.ts — the builder's "My models" library: the account's saved
// models, and the actions to reopen one on the canvas, play against it, or
// delete it from this device. Must run under <ReactFlowProvider> (fitView).

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useReactFlow } from '@xyflow/react';
import { UNLIMITED } from '@ultimate-tricki/game-core';
import type { ScreenName } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import { useLocalModels } from '@/hooks/useLocalModels';
import { ownSavedModels, parseSavedIr } from '@/utils/savedModelIr';

export interface ModelLibrary {
  models: LocalModel[];
  /** Replaces the canvas with the model; false when its IR cannot be read. */
  open: (model: LocalModel) => boolean;
  /** Opens the model on the canvas, then starts a game against it. */
  play: (model: LocalModel) => boolean;
  remove: (id: string) => void;
}

export function useModelLibrary(navigate: (screen: ScreenName) => void): ModelLibrary {
  const { t } = useTranslation();
  const { models: all, remove } = useLocalModels();
  const currentUserId = useUserStore((s) => s.session?.userId ?? null);
  const models = useMemo(() => ownSavedModels(all, currentUserId), [all, currentUserId]);
  const { fitView } = useReactFlow();

  const open = (model: LocalModel): boolean => {
    const ir = parseSavedIr(model.irJson);
    if (ir === null) return false;
    useAiBuilderStore.getState().loadFromIr(ir);
    // Auto-layout places blocks left of the origin; frame them once xyflow has measured the nodes.
    window.setTimeout(() => void fitView({ padding: 0.2, duration: 200 }), 50);
    return true;
  };

  const play = (model: LocalModel): boolean => {
    if (!open(model)) return false;
    const { profile, guestName } = useUserStore.getState();
    useGameStore
      .getState()
      .startCustomModelGame(profile?.username ?? guestName ?? t('game.youName'), model.name, model.irJson, UNLIMITED);
    navigate('game');
    return true;
  };

  return { models, open, play, remove };
}
