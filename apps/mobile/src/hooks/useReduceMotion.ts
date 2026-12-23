import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { usePrefsStore } from '../stores/prefsStore';

/** Whether to move less, because the system or the player asks for it; `null` until it is known, so nothing starts moving before then. */
export function useReduceMotion(): boolean | null {
  const chosen = usePrefsStore((s) => s.reduceMotion);
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (active) setReduced(v); }).catch(() => { if (active) setReduced(false); });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setReduced(v));
    return () => { active = false; sub.remove(); };
  }, []);
  return chosen || reduced;
}
