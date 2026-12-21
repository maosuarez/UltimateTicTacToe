// Dates and percentages in the language on screen. They are built from the dictionary (month
// names and patterns), not from Intl: Hermes lacks parts of it, and this reads the same on every phone.
import type { TFunction } from 'i18next';

type DateInput = string | number | Date;

function names(t: TFunction, key: 'format.monthsShort' | 'format.monthsLong'): string[] {
  const list: unknown = t(key, { returnObjects: true });
  return Array.isArray(list) ? list.map(String) : [];
}

/** "Dec 21, 2026" / "21 dic 2026"; empty for an invalid date. */
export function formatDate(value: DateInput, t: TFunction, style: 'short' | 'long' = 'short'): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const month = names(t, style === 'long' ? 'format.monthsLong' : 'format.monthsShort')[date.getMonth()] ?? '';
  return t(style === 'long' ? 'format.dateLong' : 'format.dateShort', { day: date.getDate(), month, year: date.getFullYear() });
}

/** `fraction` is 0..1: 0.5 reads "50%" in English and "50 %" in Spanish. */
export function formatPercent(fraction: number, t: TFunction): string {
  return t('format.percent', { value: Math.round(fraction * 100) });
}

/** Wire time of a chat message, "09:05" in any language: older apps show it as it arrives, newer ones use their own clock. */
export function wireTime(now: Date = new Date()): string {
  return [now.getHours(), now.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
}
