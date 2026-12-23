// useMatchPlayers.ts — Both players of the current match as the match view shows them.

import { formatClock } from '@ultimate-tricki/game-core';
import type { Player } from '@ultimate-tricki/types';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';

export interface MatchPlayer {
  side: Player;
  name: string;
  /** Account of the player, in an online match. */
  userId: string | null;
  color: string;
  textColor: string;
  timeLabel: string;
  active: boolean;
  captures: number;
  isYou: boolean;
}

/** X first. */
export function useMatchPlayers(): [MatchPlayer, MatchPlayer] {
  const { game, playerX, playerO, mode, timeX, timeO, timeControl, localSide } = useGameStore();
  const onlineSide = useNetworkStore((s) => s.mySide);
  const { myUserId, opponentUserId } = useNetworkStore();
  const mySide = mode === 'online' ? onlineSide : localSide;
  const player = (side: Player): MatchPlayer => ({
    side,
    name: side === 'X' ? playerX : playerO,
    userId: mode !== 'online' ? null : mySide === side ? myUserId : opponentUserId,
    color: side === 'X' ? 'var(--blue)' : 'var(--red)',
    textColor: side === 'X' ? 'var(--blue-text)' : 'var(--red-text)',
    timeLabel: formatClock(side === 'X' ? timeX : timeO, timeControl),
    active: game.turn === side,
    captures: game.sb.filter((s) => s.winner === side).length,
    isYou: mySide === side,
  });
  return [player('X'), player('O')];
}
