import { useEffect, useRef } from 'react';

/**
 * Sends the app to Home when the identity changes under it (sign-out, or a
 * guest becoming an account), so the next screen never belongs to the old one.
 */
export function useAuthScreenReset(isAuthenticated: boolean, isGuest: boolean, goHome: () => void): void {
  const prev = useRef({ isAuthenticated, isGuest });
  useEffect(() => {
    const before = prev.current;
    prev.current = { isAuthenticated, isGuest };
    const signedOut = before.isAuthenticated && !isAuthenticated;
    const guestBecameAccount = before.isGuest && !isGuest && isAuthenticated;
    if (signedOut || guestBecameAccount) goHome();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isGuest]);
}
