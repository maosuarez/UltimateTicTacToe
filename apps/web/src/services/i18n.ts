// i18n.ts — i18next initialization for the web app. Mirrors
// apps/desktop/src/services/i18n.ts so both apps share the same setup and
// dictionary shape. Initialized eagerly on import (client-only module) with
// `useSuspense: false` so Next.js App Router client components never suspend
// or hydrate a mismatched language.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { resources, DEFAULT_LANGUAGE, type SupportedLanguage } from '../locales';

void i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: DEFAULT_LANGUAGE,
    fallbackLng: DEFAULT_LANGUAGE,
    interpolation: {
      escapeValue: false, // React already protects against XSS
    },
    react: {
      useSuspense: false,
    },
  });

/** First supported language in the browser's preference order ("es-MX" counts as "es"), or null. */
export function detectLanguage(preferred: readonly string[]): SupportedLanguage | null {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (base in resources) return base as SupportedLanguage;
  }
  return null;
}

export async function setAppLanguage(lang: SupportedLanguage): Promise<void> {
  await i18n.changeLanguage(lang);
}

export default i18n;
