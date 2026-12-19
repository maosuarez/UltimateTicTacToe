import { useRef } from 'react';
import { newId } from '../services/supabase.service';
import { useGameStore } from '../stores/gameStore';

/** Keeps `make()`'s value for one game: from its end until the next game starts (or null while it is on). */
function usePerGame<T>(make: () => T): T | null {
  const winner = useGameStore((s) => s.gameWinner);
  const startedAt = useGameStore((s) => s.startedAt);
  const ref = useRef<{ key: string; value: T } | null>(null);
  if (winner === null || startedAt === null) {
    ref.current = null;
    return null;
  }
  if (ref.current?.key !== startedAt) ref.current = { key: startedAt, value: make() };
  return ref.current.value;
}

/** When the finished game ended; fixed, so the duration does not grow while the summary is open. */
export function useEndedAt(): number | null {
  return usePerGame(() => Date.now());
}

/** One id for the whole game: every save of it, and every retry, uses it. */
export function useMatchId(): string | null {
  return usePerGame(newId);
}
