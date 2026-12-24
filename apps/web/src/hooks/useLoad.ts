'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface Load<T> {
  /** Null until it arrives, and after `key` changes. */
  data: T | null;
  loading: boolean;
  error: ErrorKey | null;
  reload: () => void;
}

/** Reads something once per `key`; a null key reads nothing. */
export function useLoad<T>(key: string | null, load: () => Promise<T>): Load<T> {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: ErrorKey | null }>({ key: null, data: null, error: null });
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    setState({ key: null, data: null, error: null });
    loadRef.current()
      .then((data) => { if (!cancelled) setState({ key, data, error: null }); })
      .catch((err: unknown) => {
        console.error(`[useLoad] ${key} failed:`, err);
        if (!cancelled) setState({ key, data: null, error: errorKeyOf(err) });
      });
    return () => { cancelled = true; };
  }, [key, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  const current = state.key === key ? state : { data: null, error: null };
  return { data: current.data, error: current.error, loading: key !== null && state.key !== key, reload };
}
