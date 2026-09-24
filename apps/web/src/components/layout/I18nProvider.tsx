'use client';

import { useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/services/i18n';

// Wraps the app in react-i18next's context and keeps <html lang> in sync with
// the active language. i18n initializes eagerly on import with the 'en'
// fallback, so the server render and first client render always agree;
// settingsStore's onRehydrateStorage calls i18n.changeLanguage once the
// persisted preference loads from localStorage, and the effect below mirrors
// that onto the DOM after mount — same pattern as useSettingsDomSync — so it
// never causes a hydration mismatch.
export function I18nProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  useEffect(() => {
    const syncHtmlLang = (lng: string): void => {
      document.documentElement.lang = lng;
    };
    syncHtmlLang(i18n.language);
    i18n.on('languageChanged', syncHtmlLang);
    return () => {
      i18n.off('languageChanged', syncHtmlLang);
    };
  }, []);

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}
