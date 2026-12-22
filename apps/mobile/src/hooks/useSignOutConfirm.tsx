import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useUserStore } from '../stores/userStore';
import { useNetworkStore } from '../stores/network.store';
import { useGameStore } from '../stores/gameStore';
import { wsService } from '../services/transport/ws.service';

/** Drops a live room or match so the screen gone under it leaves no half-open connection. */
export function leaveLiveMatch(): void {
  const net = useNetworkStore.getState();
  if (net.roomCode || net.phase === 'playing') {
    wsService.disconnect();
    net.reset();
    useGameStore.getState().resetGame();
  }
}

// One wording for every Sign out button. Local match history stays on the device
// (sign-out never clears it), and a guest holds nothing but the chosen name.
export function useSignOutConfirm(): { ask: () => void; dialog: ReactElement } {
  const { t } = useTranslation();
  const { isGuest, signOut } = useUserStore();
  const [open, setOpen] = useState(false);

  const confirm = async (): Promise<void> => {
    leaveLiveMatch();
    await signOut();
    setOpen(false);
  };

  return {
    ask: () => setOpen(true),
    dialog: (
      <ConfirmDialog
        visible={open}
        title={t('signOutDialog.title')}
        message={isGuest ? t('signOutDialog.guest') : t('signOutDialog.account')}
        confirmLabel={t('signOutDialog.confirm')}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      />
    ),
  };
}
