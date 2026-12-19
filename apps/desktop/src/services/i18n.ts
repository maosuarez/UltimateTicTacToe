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

// Screen readers pick their voice from <html lang>.
const syncHtmlLang = (lng: string): void => {
  if (typeof document !== 'undefined') document.documentElement.lang = lng;
};
syncHtmlLang(DEFAULT_LANGUAGE);
i18n.on('languageChanged', syncHtmlLang);

export async function setAppLanguage(lang: SupportedLanguage): Promise<void> {
  await i18n.changeLanguage(lang);
}

export default i18n;
