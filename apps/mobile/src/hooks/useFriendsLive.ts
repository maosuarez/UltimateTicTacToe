import { useEffect } from 'react';
import { useChallengeStore } from '../stores/challenge.store';
import { usePresenceStore } from '../stores/presence.store';
import { useUserStore } from '../stores/userStore';

/** While an account is signed in: its presence, its friends' and the challenges between them. */
export function useFriendsLive(): void {
  const userId = useUserStore((s) => (s.session && !s.session.isAnonymous ? s.session.userId : null));
  useEffect(() => {
    if (userId === null) return;
    const stopPresence = usePresenceStore.getState().follow(userId);
    const stopChallenges = useChallengeStore.getState().listen(userId);
    return () => { stopPresence(); stopChallenges(); };
  }, [userId]);
}
