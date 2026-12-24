'use client';

import type { Player } from '@ultimate-tricki/types';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';

/** Side of the player on this device. */
export function useMySide(): Player {
  const { mode, localSide } = useGameStore();
  const onlineSide = useNetworkStore((s) => s.mySide);
  return mode === 'online' ? onlineSide ?? 'X' : localSide;
}

/** Account behind each side of the match; null for a guest name or a local rival. */
export function usePlayerIds(): Record<Player, string | null> {
  const online = useGameStore((s) => s.mode === 'online');
  const { myUserId, opponentUserId } = useNetworkStore();
  const me = useMySide();
  if (!online) return { X: null, O: null };
  return me === 'X' ? { X: myUserId, O: opponentUserId } : { X: opponentUserId, O: myUserId };
}
