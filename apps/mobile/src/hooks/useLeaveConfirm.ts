import { useEffect, useState } from 'react';

// Leave flow shared by the Back button and on-screen leave links. The dialog is
// only ever visible while the game is in progress, so a match that ends under
// it closes it (and the result shows) without any action from the player.
export function useLeaveConfirm(inProgress: boolean, leave: () => void) {
  const [asked, setAsked] = useState(false);
  const open = asked && inProgress;

  useEffect(() => {
    if (!inProgress) setAsked(false);
  }, [inProgress]);

  return {
    open,
    requestLeave: (): void => (inProgress ? setAsked(true) : leave()),
    stay: (): void => setAsked(false),
    confirmLeave: (): void => { setAsked(false); leave(); },
    // For Back: true when it closed an open dialog.
    dismiss: (): boolean => { if (!open) return false; setAsked(false); return true; },
  };
}
