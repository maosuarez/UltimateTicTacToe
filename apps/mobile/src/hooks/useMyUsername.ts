import { useCallback, useEffect, useState } from 'react';
import { useUserStore } from '../stores/userStore';
import { readMyProfile } from './readMyRating';

export type MyUsername =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; username: string };

/** Profile username of the signed-in account; never derived from the email. Guests and signed-out users are always `ready` with no name. */
export function useMyUsername(): MyUsername & { retry: () => void } {
  const userId = useUserStore((s) => (s.isGuest ? null : s.session?.userId ?? null));
  const [state, setState] = useState<MyUsername>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setState({ status: 'loading' });
    void readMyProfile().then((profile) => {
      if (cancelled) return;
      setState(profile?.username.trim() ? { status: 'ready', username: profile.username.trim() } : { status: 'failed' });
    });
    return () => { cancelled = true; };
  }, [userId, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...(userId ? state : { status: 'ready' as const, username: '' }), retry };
}
