'use client';

import { rematchPhase, type RematchPhase } from '@ultimate-tricki/game-core';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';

export interface RematchOffer {
  phase: RematchPhase;
  /** The rival's name in the match that ended. */
  rival: string;
}

/** Where the rematch of the finished online match stands. */
export function useRematchOffer(): RematchOffer {
  const { rematchAskedAt, rematchSilent, rivalRematch, mySide } = useNetworkStore();
  const { playerX, playerO } = useGameStore();
  return {
    phase: rematchPhase({ asked: rematchAskedAt !== null, silent: rematchSilent, rival: rivalRematch }),
    rival: mySide === 'X' ? playerO : playerX,
  };
}
