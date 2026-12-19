'use client';

import { guestFromWire, lacksAccount } from '@ultimate-tricki/game-core';
import { supabaseService } from '@/services/supabase.service';
import { useNetworkStore } from '@/stores/network.store';
import type { RoomPlayer } from '@/types/network.types';

/** The room's players as the host sends them: each entry says whether that player has an account. */
export function playersWithAccounts(): RoomPlayer[] {
  const { players, myPlayerId, myUserId, opponentUserId, myIsGuest, opponentIsGuest } = useNetworkStore.getState();
  return players.map((p) => {
    const mine = p.playerId === myPlayerId;
    const userId = mine ? myUserId : p.isHost ? null : opponentUserId;
    const guest = mine ? myIsGuest : opponentIsGuest;
    return userId ? { ...p, userId, ...(guest ? { guest } : {}) } : p;
  });
}

/** Joiner side of room_state: learns the host's account, which only the host could announce. */
export function learnHostAccount(players: RoomPlayer[]): void {
  const host = players.find((p) => p.isHost);
  if (host?.userId) useNetworkStore.getState().setOpponentUserId(host.userId);
  useNetworkStore.getState().setOpponentIsGuest(guestFromWire(host?.guest));
}

/** A start message that disagrees with what the lobby showed. Only the joiner has anything to compare. */
export function noteRatedClaim(claim: boolean | undefined): void {
  const { isHost, rated } = useNetworkStore.getState();
  if (!isHost && claim !== undefined && claim !== rated) useNetworkStore.getState().setRatedMismatch(true);
}

/**
 * The joiner compares the value the server stored for the match with the one
 * the lobby showed, and keeps the stored one: a modified host could otherwise
 * show "casual" and start a rated match.
 */
export async function verifyStoredRated(matchId: string): Promise<void> {
  const { isHost, myUserId, myIsGuest, opponentUserId, opponentIsGuest, rated } = useNetworkStore.getState();
  if (isHost || !myUserId) return;
  const shownRated = rated && !lacksAccount({ userId: myUserId, guest: myIsGuest }, { userId: opponentUserId, guest: opponentIsGuest });
  try {
    const stored = await supabaseService.matches.getActiveMatch();
    if (!stored || stored.id !== matchId || stored.isRated === shownRated) return;
    // Stored rated after the lobby said casual is the dangerous case. The other way (an older
    // host that sent no guest flag) is just the server being stricter: show the stored value quietly.
    useNetworkStore.setState((s) => ({ rated: stored.isRated, ratedMismatch: s.ratedMismatch || stored.isRated }));
  } catch (err) {
    console.warn('[useOnlineGame] could not verify the rated value:', err);
  }
}
