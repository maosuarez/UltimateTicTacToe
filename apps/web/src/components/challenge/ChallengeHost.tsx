'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useChallengeStore } from '@/stores/challenge.store';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import { IncomingChallenge } from './IncomingChallenge';

/** Follows the challenges of the signed-in account on every page. */
export function ChallengeHost(): React.ReactElement {
  const router = useRouter();
  const pathname = usePathname();
  const userId = useUserStore((s) => (s.session && !s.session.isAnonymous ? s.session.userId : null));
  const playing = useGameStore((s) => s.isActive && s.gameWinner === null);
  useEffect(() => (userId === null ? undefined : useChallengeStore.getState().listen(userId)), [userId]);
  return <IncomingChallenge inMatch={playing && pathname === '/play'} onAccepted={() => router.push('/lobby')} />;
}
