'use client';

import { matchRating, lacksAccount, type MatchRating } from '@ultimate-tricki/game-core';
import { useNetworkStore } from '@/stores/network.store';

/** Rated or Casual for the current room or match, from the host's choice and who has an account. */
export function useMatchRating(): { rating: MatchRating; noAccount: boolean; mismatch: boolean } {
  const rated = useNetworkStore((s) => s.rated);
  const mismatch = useNetworkStore((s) => s.ratedMismatch);
  const myUserId = useNetworkStore((s) => s.myUserId);
  const opponentUserId = useNetworkStore((s) => s.opponentUserId);
  const myIsGuest = useNetworkStore((s) => s.myIsGuest);
  const opponentIsGuest = useNetworkStore((s) => s.opponentIsGuest);
  const me = { userId: myUserId, guest: myIsGuest };
  const opponent = { userId: opponentUserId, guest: opponentIsGuest };
  const opponentIn = useNetworkStore((s) => s.players.length >= 2 || s.opponentUserId !== null);
  // A host still alone cannot know whether the opponent will have an account.
  const noAccount = myUserId === null || myIsGuest || (opponentIn && lacksAccount(me, opponent));
  const rating = opponentIn ? matchRating(rated, me, opponent) : rated && myUserId !== null && !myIsGuest ? 'rated' : 'casual';
  return { rating, noAccount, mismatch };
}
