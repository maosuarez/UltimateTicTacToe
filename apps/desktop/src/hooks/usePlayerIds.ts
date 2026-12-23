import type { Player } from '@ultimate-tricki/types';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { localPlayerSide } from '@/utils/matchStatus';

/** Account behind each side of the match; null for a bot, a guest name or a local rival. */
export function usePlayerIds(): Record<Player, string | null> {
  const mode = useGameStore((s) => s.mode);
  const botSide = useGameStore((s) => s.botSide);
  const { mySide, myUserId, opponentUserId } = useNetworkStore();
  const accountId = useUserStore((s) => s.session?.userId ?? null);
  // Both players of a hotseat game share this device, so neither is the account.
  if (mode === 'local') return { X: null, O: null };
  const mine = mode === 'online' ? myUserId : accountId;
  const rival = mode === 'online' ? opponentUserId : null;
  return localPlayerSide(mode, mySide, botSide) === 'X' ? { X: mine, O: rival } : { X: rival, O: mine };
}
