// Pure back-stack for the useState-based screen switcher. Tabs are roots (Back
// from one goes to Play); secondary screens return to whichever screen opened
// them. The stack only holds secondary-screen origins, so it is bounded by the
// number of screens and revisiting a screen truncates it instead of looping.
import type { Screen } from '../types/navigation.types';

export interface ScreenHistory {
  current: Screen;
  stack: Screen[];
}

// 'home' is the Play tab (see TabBar).
const TAB_ROOTS: readonly Screen[] = ['home', 'ranking', 'friends', 'history', 'profile'];

export const initialHistory: ScreenHistory = { current: 'home', stack: [] };

export function navigateTo(h: ScreenHistory, next: Screen): ScreenHistory {
  if (next === h.current) return h;
  if (TAB_ROOTS.includes(next)) return { current: next, stack: [] };
  const seen = h.stack.indexOf(next);
  if (seen !== -1) return { current: next, stack: h.stack.slice(0, seen) };
  return { current: next, stack: [...h.stack, h.current] };
}

// null means "nothing left to go back to": the system may close the app.
export function goBack(h: ScreenHistory): ScreenHistory | null {
  if (h.stack.length > 0) return { current: h.stack[h.stack.length - 1], stack: h.stack.slice(0, -1) };
  if (h.current !== 'home') return initialHistory;
  return null;
}
