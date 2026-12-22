import { useEffect, useState } from 'react';
import { useAppForeground } from '../components/ui/emptyMotion';
import { useReduceMotion } from './useReduceMotion';

const MOVE_MS = 700;
/** Moves' worth of time the finished game stays before it starts again. */
const HOLD_STEPS = 5;

/** How many of `total` demo moves are on the board. All of them, still, with reduced motion or in the background. */
export function useDemoStep(total: number): number {
  const reduced = useReduceMotion();
  const foreground = useAppForeground();
  const running = reduced === false && foreground;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    setTick(0);
    const timer = setInterval(() => setTick((n) => (n + 1) % (total + HOLD_STEPS)), MOVE_MS);
    return () => clearInterval(timer);
  }, [running, total]);
  return running ? Math.min(tick, total) : total;
}
