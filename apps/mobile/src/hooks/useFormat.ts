import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import * as fmt from '../utils/format';

/** The format helpers bound to the language on screen; re-renders when it changes. */
export function useFormat() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? i18n.language;
  return useMemo(() => ({
    lang,
    date: (v: Parameters<typeof fmt.formatDate>[0], style?: 'short' | 'long') => fmt.formatDate(v, t, style),
    percent: (fraction: number) => fmt.formatPercent(fraction, t),
  }), [t, lang]);
}
