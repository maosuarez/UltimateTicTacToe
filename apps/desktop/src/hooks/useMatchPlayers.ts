import { useTranslation } from 'react-i18next';
import { formatClock } from '@ultimate-tricki/game-core';
import type { Player } from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';
import { agentTierFromId } from '@/config/aiAgents';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { linkState, localPlayerSide, opponentPresence } from '@/utils/matchStatus';
import type { PlayerCard } from '@/components/game/PlayerCard';
import { useChatBubbles } from './useChatBubbles';
import { useLoad } from './useLoad';
import { usePlayerIds } from './usePlayerIds';
import { usePlayerName } from './usePlayerName';

type CardProps = Omit<Parameters<typeof PlayerCard>[0], 'color'>;

const LOW_TIME = 30;
const DIRECTION = ['↖', '↑', '↗', '←', '●', '→', '↙', '↓', '↘'];

/** Rating of an account in an online match; null while unknown, or without one. */
function useRating(userId: string | null): number | null {
  const { data } = useLoad(userId, async () => supabaseService.profile.getProfile(userId ?? ''));
  return data?.rating ?? null;
}

/** What the card of each side says. `me` is the player on this device, who goes below the board. */
export function useMatchPlayers(isThinking: boolean): { me: Player; card: (side: Player) => CardProps } {
  const { t } = useTranslation();
  const displayName = usePlayerName();
  const { game, playerX, playerO, gameWinner, timeX, timeO, timeControl, aiAgentId, botSide, mode } = useGameStore();
  const { mySide, status, failure, opponentAway, myIsGuest, opponentIsGuest } = useNetworkStore();
  const ids = usePlayerIds();
  const bubbles = useChatBubbles();
  const online = mode === 'online';
  const me = localPlayerSide(mode, mySide, botSide);
  const rival: Player = me === 'X' ? 'O' : 'X';
  const myRating = useRating(online && !myIsGuest ? ids[me] : null);
  const rivalRating = useRating(online && !opponentIsGuest ? ids[rival] : null);
  // Custom Python agents have no fixed difficulty id, so they always map to the
  // 'custom' (Neural Master) avatar; built-in agents resolve their tier from `aiAgentId`.
  const botTier = mode === 'custom_agent' ? 'custom' : mode === 'ai' ? agentTierFromId(aiAgentId) : undefined;

  const subtitle = (side: Player): string => {
    if (gameWinner === null && game.turn === side) {
      if (side === botSide && isThinking) return t('game.thinking');
      return game.activeSb === null ? t('game.playAnywhere') : t('game.mustPlayIn', { board: DIRECTION[game.activeSb] });
    }
    if (online) {
      const rating = side === me ? myRating : rivalRating;
      return rating === null ? t('game.modeOnline') : `ELO ${rating}`;
    }
    if (side === botSide) return t(botTier && botTier !== 'custom' ? `create.diff.${botTier}` : 'game.modeBadgeAi');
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
        subtitle: subtitle(side),
        timeLabel: formatClock(time, timeControl),
        lowTime: !timeControl.unlimited && time <= LOW_TIME,
        active: gameWinner === null ? game.turn === side : gameWinner === side,
        captures: game.sb.filter((s) => s.winner === side).length,
        // Both players of a hotseat game share this device.
        isYou: mode !== 'local' && side === me,
        botTier: botSide === side ? botTier : undefined,
        status: online && side !== me ? opponentPresence(linkState({ status, failure, opponentAway })) : undefined,
        message: online ? (side === me ? bubbles.mine : bubbles.rival) : null,
      };
    },
  };
}
