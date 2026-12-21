import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import * as fmt from '@/utils/format';

/** The format helpers bound to the language on screen; re-renders when it changes. */
export function useFormat() {
  const { i18n } = useTranslation();
  // Some tests replace react-i18next with a stub that has no instance.
  const lang = i18n?.resolvedLanguage ?? i18n?.language ?? 'en';
  return useMemo(() => ({
    lang,
    date: (v: Parameters<typeof fmt.formatDate>[0], style?: 'short' | 'long') => fmt.formatDate(v, lang, style),
    time: (v: Parameters<typeof fmt.formatTime>[0]) => fmt.formatTime(v, lang),
    number: (v: number) => fmt.formatNumber(v, lang),
    percent: (fraction: number) => fmt.formatPercent(fraction, lang),
    relative: (v: Parameters<typeof fmt.formatRelative>[0], style?: 'narrow' | 'long') => fmt.formatRelative(v, lang, Date.now(), style),
    megabytes: (bytes: number) => fmt.formatMegabytes(bytes, lang),
    duration: (seconds: number) => fmt.formatDuration(seconds, lang),
    decimal: (v: number, digits?: number) => fmt.formatDecimal(v, lang, digits),
    millis: (ms: number) => fmt.formatMillis(ms, lang),
    gigabytes: (bytes: number) => fmt.formatGigabytes(bytes, lang),
  }), [lang]);
}
