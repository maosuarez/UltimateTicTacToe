import { useState, type ReactElement } from 'react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useUserStore } from '../stores/userStore';
import { useNetworkStore } from '../stores/network.store';
import { useGameStore } from '../stores/gameStore';
import { wsService } from '../services/transport/ws.service';

// One wording for every Sign out button. Local match history stays on the device
// (sign-out never clears it), and a guest holds nothing but the chosen name.
export function useSignOutConfirm(): { ask: () => void; dialog: ReactElement } {
  const { isGuest, signOut } = useUserStore();
  const [open, setOpen] = useState(false);

  const confirm = async (): Promise<void> => {
    // Drop a live room or match first so the screen gone under it leaves no half-open connection.
    const net = useNetworkStore.getState();
    if (net.roomCode || net.phase === 'playing') {
      wsService.disconnect();
      net.reset();
      useGameStore.getState().resetGame();
    }
    await signOut();
    setOpen(false);
  };

  return {
    ask: () => setOpen(true),
    dialog: (
      <ConfirmDialog
        visible={open}
        title="Sign out?"
        message={isGuest
          ? 'Your guest session ends and the guest name is discarded. Matches saved on this device stay.'
          : 'You will need to sign in again. Matches saved to your account and on this device are kept.'}
        confirmLabel="Sign out"
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      />
    ),
  };
}
