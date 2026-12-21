// i18next setup for the mobile app. Same shape as web and desktop (en/es dictionaries, English
// fallback); the language itself is chosen by hooks/useInitialLanguage and hooks/useLanguage.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { resources, DEFAULT_LANGUAGE, type SupportedLanguage } from '../locales';
import { ensurePluralRules } from './pluralRules';

ensurePluralRules();

void i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: DEFAULT_LANGUAGE,
    fallbackLng: DEFAULT_LANGUAGE,
    initAsync: false,
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });

/** First supported language in a preference list ("es-CO" counts as "es"), or null. */
export function detectLanguage(preferred: readonly string[]): SupportedLanguage | null {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (base in resources) return base as SupportedLanguage;
  }
  return null;
}

/** The phone's language when it is one of ours; null when unknown or the native module fails. */
export function deviceLanguage(): SupportedLanguage | null {
  try {
    return detectLanguage(getLocales().map((l) => l.languageTag));
  } catch {
    return null;
  }
}

export async function setAppLanguage(lang: SupportedLanguage): Promise<void> {
  await i18n.changeLanguage(lang);
}

export default i18n;
