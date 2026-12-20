'use client';

import { useRouter } from 'next/navigation';
import i18n from '@/services/i18n';
import { usePlayerName } from '@/hooks/usePlayerName';
import { useGameStore } from '@/stores/gameStore';
import { useSettingsStore } from '@/stores/settingsStore';

/** Opens the match in progress, or starts a local one with the last local settings. */
export function usePlayNow(): () => void {
  const router = useRouter();
  const playerName = usePlayerName();

  return () => {
    const { isActive, gameWinner, startLocalGame } = useGameStore.getState();
    if (!isActive || gameWinner !== null) {
      startLocalGame(playerName, i18n.t('game.player2'), useSettingsStore.getState().localTimeControl);
    }
    router.push('/play');
  };
}
