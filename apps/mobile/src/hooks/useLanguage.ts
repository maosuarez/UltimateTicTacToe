import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { storageService } from '../services/storage.service';
import { setAppLanguage } from '../services/i18n';
import type { SupportedLanguage } from '../locales';

/** The language on screen and a way to choose another: applied at once, then remembered for the next launch. */
export function useLanguage(): { language: SupportedLanguage; choose: (lang: SupportedLanguage) => Promise<void> } {
  const { i18n } = useTranslation();
  const choose = useCallback(async (lang: SupportedLanguage): Promise<void> => {
    await setAppLanguage(lang);
    try {
      await storageService.setLanguagePreference(lang);
    } catch (err) {
      // The choice still holds until the app closes.
      console.warn('[language] could not save the choice:', err);
    }
  }, []);
  return { language: i18n.resolvedLanguage === 'es' ? 'es' : 'en', choose };
}
