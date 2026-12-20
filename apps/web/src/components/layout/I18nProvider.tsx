'use client';

import { useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/services/i18n';
import { useInitialLanguage } from '@/hooks/useInitialLanguage';

// Wraps the app in react-i18next's context and keeps <html lang> in sync with
// the active language. i18n initializes eagerly on import with the 'en'
// fallback, so the server render and first client render always agree;
// useInitialLanguage then applies the saved or detected language after
// hydration, and the effect below mirrors it onto the DOM.
export function I18nProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  useInitialLanguage();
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
