import { useCallback, useState } from 'react';
import type { Screen } from '../types/navigation.types';
import { goBack, initialHistory, navigateTo, type ScreenHistory } from '../utils/screenHistory';

// resetKey changes with the signed-in identity: history from another session must not survive.
export function useScreenHistory(resetKey: string | null) {
  const [state, setState] = useState<{ key: string | null; h: ScreenHistory }>({ key: resetKey, h: initialHistory });
  const h = state.key === resetKey ? state.h : initialHistory;
  if (state.key !== resetKey) setState({ key: resetKey, h: initialHistory });

  const navigate = useCallback((next: Screen) => setState((s) => ({ ...s, h: navigateTo(s.h, next) })), []);
  // false = nothing to go back to; the caller lets the system close the app.
  const back = (): boolean => {
    const prev = goBack(h);
    if (!prev) return false;
    setState((s) => ({ ...s, h: prev }));
    return true;
  };
  return { screen: h.current, navigate, back };
}
