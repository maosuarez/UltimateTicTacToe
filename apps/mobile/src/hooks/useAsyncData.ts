import { useCallback, useEffect, useRef, useState } from 'react';
import { errorKeyOf, type ErrorKey } from '../utils/errorMessage';

export interface AsyncData<T> {
  /** Last good answer for the current inputs. Kept when a refresh fails. */
  data: T | null;
  /** True while any request is in flight, including a refresh over existing data. */
  loading: boolean;
  /** i18n key of the last failure's message; cleared when a request starts. */
  error: ErrorKey | null;
  /** Refetches now; a request already in flight is superseded. */
  reload: () => void;
  /** reload() for a Retry button: ignored while a request is already running. */
  retry: () => void;
}

/** Whole-load limit. The client also retries failed reads, so a dead connection could otherwise spin for over a minute. */
export const LOAD_DEADLINE_MS = 30_000;

function withDeadline<T>(work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const e = new Error('Request timed out');
      e.name = 'TimeoutError';
      reject(e);
    }, LOAD_DEADLINE_MS);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

function sameDeps(a: unknown[], b: unknown[]): boolean {
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}

/** Runs `load` on mount / when `enabled` flips on or `deps` change; skips entirely when disabled. */
export function useAsyncData<T>(load: () => Promise<T>, enabled: boolean, deps: unknown[] = []): AsyncData<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [tick, setTick] = useState(0);
  const [seen, setSeen] = useState({ enabled, deps });
  const busy = useRef(enabled);

  // New inputs (another user): nothing from the previous ones may stay on screen.
  if (seen.enabled !== enabled || !sameDeps(seen.deps, deps)) {
    setSeen({ enabled, deps });
    setData(null);
    setError(null);
    setLoading(enabled);
  }

  useEffect(() => {
    if (!enabled) { busy.current = false; setLoading(false); return; }
    // Each run owns its answer: cleanup (new inputs, a newer reload, unmount) disowns it.
    let current = true;
    busy.current = true;
    setLoading(true);
    setError(null);
    withDeadline(load())
      .then((d) => { if (current) { setData(d); busy.current = false; setLoading(false); } })
      .catch((e: unknown) => {
        if (!current) return;
        console.warn('[load] failed:', e);
        setError(errorKeyOf(e));
        busy.current = false;
        setLoading(false);
      });
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, tick, ...deps]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const retry = useCallback(() => {
    if (busy.current) return;
    busy.current = true; // before the re-render, so a second tap in the same frame is ignored
    setTick((t) => t + 1);
  }, []);
  return { data, loading, error, reload, retry };
}
