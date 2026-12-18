'use client';

import { useEffect } from 'react';
import { useGameStore } from '@/stores/gameStore';

/** Runs the clocks of the active match while the calling page is mounted. */
export function useMatchClock(): void {
  const turn = useGameStore((s) => s.game.turn);
  const startedAt = useGameStore((s) => s.startedAt);
  const isFinished = useGameStore((s) => s.gameWinner !== null);

  useEffect(() => {
    if (isFinished) return;
    const { tickTimer } = useGameStore.getState();
    const timer = setInterval(() => tickTimer(), 1000);
    return () => clearInterval(timer);
  }, [turn, isFinished]);

  useEffect(() => {
    if (isFinished) return;
    useGameStore.getState().resumePlayedTime();
    return () => useGameStore.getState().pausePlayedTime();
  }, [startedAt, isFinished]);
}
