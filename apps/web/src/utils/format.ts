// Dates, times, numbers and durations through Intl, always in the language
// the interface is showing. Pure: callers pass the language (see hooks/useFormat).

type DateInput = string | number | Date;

const toDate = (value: DateInput): Date => (value instanceof Date ? value : new Date(value));

export function formatDate(value: DateInput, lang: string, style: 'short' | 'long' = 'short'): string {
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: style, year: 'numeric' }).format(toDate(value));
}

export function formatTime(value: DateInput, lang: string): string {
  return new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' }).format(toDate(value));
}

export function formatNumber(value: number, lang: string): string {
  return new Intl.NumberFormat(lang).format(value);
}

/** `fraction` is 0..1, so 0.5 reads "50%" in English and "50 %" in Spanish. */
export function formatPercent(fraction: number, lang: string): string {
  return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 }).format(fraction);
}

/** "12.3 MB" with the language's decimal separator. */
export function formatMegabytes(bytes: number, lang: string): string {
  return new Intl.NumberFormat(lang, { style: 'unit', unit: 'megabyte', unitDisplay: 'short', maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(bytes / (1024 * 1024));
}

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;

/**
 * "3d ago" / "yesterday" text relative to `now`. English reads well in its narrow form;
 * elsewhere the narrow month ("hace 7 m.") is ambiguous with minutes, so the long form is used.
 */
export function formatRelative(value: DateInput, lang: string, now: number = Date.now(), style: 'narrow' | 'long' = lang.startsWith('en') ? 'narrow' : 'long'): string {
  const seconds = Math.round((toDate(value).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto', style });
  const abs = Math.abs(seconds);
  if (abs < MINUTE) return rtf.format(0, 'second');
  if (abs < HOUR) return rtf.format(Math.trunc(seconds / MINUTE), 'minute');
  if (abs < DAY) return rtf.format(Math.trunc(seconds / HOUR), 'hour');
  if (abs < 7 * DAY) return rtf.format(Math.trunc(seconds / DAY), 'day');
  if (abs < 30 * DAY) return rtf.format(Math.trunc(seconds / (7 * DAY)), 'week');
  if (abs < 365 * DAY) return rtf.format(Math.trunc(seconds / (30 * DAY)), 'month');
  return rtf.format(Math.trunc(seconds / (365 * DAY)), 'year');
}

/** "1h 05m", "5m 07s", "42s". Zero-length durations read "0s". */
export function formatDuration(totalSeconds: number, lang: string): string {
  const total = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(total / HOUR);
  const m = Math.floor((total % HOUR) / MINUTE);
  const s = total % MINUTE;
  // English reads best as 5m 07s; other languages need the spaced short form (5 min 07 s).
  const unitDisplay = lang.startsWith('en') ? 'narrow' : 'short';
  const unit = (value: number, name: 'hour' | 'minute' | 'second', pad = false): string =>
    new Intl.NumberFormat(lang, { style: 'unit', unit: name, unitDisplay, minimumIntegerDigits: pad ? 2 : 1 }).format(value);
  if (h > 0) return `${unit(h, 'hour')} ${unit(m, 'minute', true)}`;
  if (m > 0) return `${unit(m, 'minute')} ${unit(s, 'second', true)}`;
  return unit(s, 'second');
}
