import { useChallengeStore } from '@/stores/challenge.store';
import { useGameStore } from '@/stores/gameStore';
import { useLiveMatchStore } from '@/stores/liveMatch.store';
import { useNetworkStore } from '@/stores/network.store';

/** In an online match, on this device or another, or in a room, except the one of my own challenge: not the moment for a challenge. */
export function useMatchBusy(): boolean {
  const mine = useChallengeStore((s) => s.outgoing !== null);
  const online = useNetworkStore((s) => s.roomCode !== null || s.phase === 'playing');
  const ended = useGameStore((s) => s.gameWinner !== null);
  const playing = useNetworkStore((s) => s.phase === 'playing');
  const elsewhere = useLiveMatchStore((s) => s.elsewhere !== null);
  return elsewhere || (online && !(playing && ended) && !(mine && !playing));
}
