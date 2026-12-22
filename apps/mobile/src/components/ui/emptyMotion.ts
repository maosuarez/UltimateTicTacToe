import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** [percent of the cycle, value] pairs, like CSS keyframes; values are interpolated linearly. */
export type Stops = ReadonlyArray<readonly [number, number]>;

export function sample(stops: Stops, p: number): number {
  const pct = p * 100;
  const next = stops.findIndex(([at]) => at >= pct);
  if (next === -1) return stops[stops.length - 1][1];
  if (next === 0) return stops[0][1];
  const [p0, v0] = stops[next - 1];
  const [p1, v1] = stops[next];
  return p1 === p0 ? v1 : v0 + ((v1 - v0) * (pct - p0)) / (p1 - p0);
}

const FRAME_MS = 33;

/** False while the app is in the background, so nothing keeps drawing there. */
export function useAppForeground(): boolean {
  const [fg, setFg] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setFg(s !== 'background'));
    return () => sub.remove();
  }, []);
  return fg;
}

/** Position in a looping cycle of `ms`, about 30 times a second; stays at 0 and runs nothing while inactive or in the background. */
export function useCycle(ms: number, active: boolean): number {
  const [p, setP] = useState(0);
  const foreground = useAppForeground();
  const running = active && foreground;
  useEffect(() => {
    if (!running) { setP(0); return; }
    let raf = 0;
    let last = 0;
    const start = Date.now();
    const tick = (): void => {
      const now = Date.now();
      if (now - last >= FRAME_MS) { last = now; setP(((now - start) % ms) / ms); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ms, running]);
  return p;
}
