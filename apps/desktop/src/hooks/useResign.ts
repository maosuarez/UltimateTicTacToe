import type { ScreenName } from '@ultimate-tricki/types';
import { useGameStore } from '@/stores/gameStore';
import { useSettingsStore } from '@/stores/settingsStore';

interface ResignOptions {
  navigate: (screen: ScreenName) => void;
  /** Resigns the online match (server call, or a local resolution for a guest). */
  sendResign: () => void;
  closeDialog: () => void;
  openDialog: () => void;
}

/**
 * Resignation as the player triggers it. "Confirm resignation" applies to local
 * and AI games; an online resignation always asks, because it is a loss for real.
 */
export function useResign({ navigate, sendResign, closeDialog, openDialog }: ResignOptions): { resign: () => void; requestResign: () => void } {
  const confirmResign = useSettingsStore((s) => s.confirmResign);

  const resign = (): void => {
    closeDialog();
    if (useGameStore.getState().mode === 'online') {
      // The result window opens through the game page's own effect, as for a grid win.
      sendResign();
      return;
    }
    useGameStore.getState().resetGame();
    navigate('home');
  };

  const requestResign = (): void => {
    if (useGameStore.getState().mode === 'online' || confirmResign) openDialog();
    else resign();
  };

  return { resign, requestResign };
}
