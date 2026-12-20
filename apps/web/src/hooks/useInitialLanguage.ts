'use client';

import { useLayoutEffect } from 'react';
import { detectLanguage, setAppLanguage } from '@/services/i18n';
import { useSettingsStore } from '@/stores/settingsStore';

/**
 * Picks the language once the page has hydrated: a saved choice wins, otherwise
 * the browser's preference, otherwise English. Detection is not saved as a choice.
 */
export function applyInitialLanguage(preferred: readonly string[]): void {
  const { language, languageChosen, setDetectedLanguage } = useSettingsStore.getState();
  if (languageChosen) {
    void setAppLanguage(language);
    return;
  }
  const detected = detectLanguage(preferred);
  if (detected !== null) setDetectedLanguage(detected);
  else void setAppLanguage(language);
}

// Layout effect: it runs after hydration and before the first paint, so the
// translated text never shows English first.
export function useInitialLanguage(): void {
  useLayoutEffect(() => {
    applyInitialLanguage(typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]);
  }, []);
}
