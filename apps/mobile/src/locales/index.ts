import en from './en.json';
import es from './es.json';

export const resources = {
  en: { translation: en },
  es: { translation: es },
} as const;

export type SupportedLanguage = 'en' | 'es';
export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';
