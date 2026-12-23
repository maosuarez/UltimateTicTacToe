import { useEffect, useState } from 'react';

/** Whether a notice was closed for good, remembered in localStorage; null until that is known. */
export function useDismissed(key: string): [boolean | null, () => void] {
  const [dismissed, setDismissed] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(key) === '1');
    } catch {
      setDismissed(false);
    }
  }, [key]);

  const dismiss = (): void => {
    try {
      window.localStorage.setItem(key, '1');
    } catch {
      // Storage unavailable (private mode): hide for this visit only.
    }
    setDismissed(true);
  };
  return [dismissed, dismiss];
}
