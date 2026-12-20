import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** The system's reduce-motion setting; `null` until it is known, so nothing starts moving before then. */
export function useReduceMotion(): boolean | null {
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (active) setReduced(v); }).catch(() => { if (active) setReduced(false); });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setReduced(v));
    return () => { active = false; sub.remove(); };
  }, []);
  return reduced;
}
