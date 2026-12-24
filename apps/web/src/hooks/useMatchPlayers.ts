'use client';

import { useTranslation } from 'react-i18next';
import { formatClock } from '@ultimate-tricki/game-core';
import type { Player } from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { linkState, opponentPresence } from '@/utils/matchStatus';
import type { PlayerCard } from '@/components/play/PlayerCard';
import { useChatBubbles } from './useChatBubbles';
import { useLoad } from './useLoad';
import { useBotName } from './useBotName';
import { useMySide, usePlayerIds } from './usePlayerIds';

type CardProps = Parameters<typeof PlayerCard>[0];

const LOW_TIME = 30;
const DIRECTION = ['↖', '↑', '↗', '←', '●', '→', '↙', '↓', '↘'];

/** Rating of an account in an online match; null while unknown, or without one. */
function useRating(userId: string | null): number | null {
  const { data } = useLoad(userId, async () => supabaseService.profile.getProfile(userId ?? ''));
  return data?.rating ?? null;
}

/** What the card of each side says. `me` is the player on this device, who goes below the board. */
export function useMatchPlayers(): { me: Player; card: (side: Player) => CardProps } {
  const { t } = useTranslation();
  const displayName = useBotName();
  const { game, playerX, playerO, gameWinner, timeX, timeO, timeControl, mode } = useGameStore();
  const { status, failure, opponentAway, myIsGuest, opponentIsGuest } = useNetworkStore();
  const ids = usePlayerIds();
  const bubbles = useChatBubbles();
  const online = mode === 'online';
  const me = useMySide();
  const rival: Player = me === 'X' ? 'O' : 'X';
  const myRating = useRating(online && !myIsGuest ? ids[me] : null);
  const rivalRating = useRating(online && !opponentIsGuest ? ids[rival] : null);

  const subtitle = (side: Player): string => {
    if (gameWinner === null && game.turn === side) {
      return game.activeSb === null ? t('game.playAnywhere') : t('game.mustPlayIn', { board: DIRECTION[game.activeSb] });
    }
    if (online) {
      const rating = side === me ? myRating : rivalRating;
      return rating === null ? t('game.modeOnline') : `ELO ${rating}`;
    }
    return t('game.thisDevice');
  };

  return {
    me,
    card: (side) => {
      const time = side === 'X' ? timeX : timeO;
      return {
        side,
        name: displayName(side === 'X' ? playerX : playerO),
        userId: ids[side],
        color: side === 'X' ? 'var(--blue)' : 'var(--red)',
        subtitle: subtitle(side),
        timeLabel: formatClock(time, timeControl),
        lowTime: !timeControl.unlimited && time <= LOW_TIME,
        active: gameWinner === null ? game.turn === side : gameWinner === side,
        captures: game.sb.filter((s) => s.winner === side).length,
        isYou: side === me,
        status: online && side !== me ? opponentPresence(linkState({ status, failure, opponentAway })) : undefined,
        message: online ? (side === me ? bubbles.mine : bubbles.rival) : null,
      };
    },
  };
}
