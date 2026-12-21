import { describe, expect, it } from 'vitest';
import { formatDate, formatDecimal, formatDuration, formatGigabytes, formatMegabytes, formatMillis, formatNumber, formatPercent, formatRelative, formatTime } from '../format';

const NOW = Date.UTC(2026, 11, 19, 12, 0, 0);
const ago = (seconds: number): number => NOW - seconds * 1000;
// Intl separates numbers and units with non-breaking spaces; compare as plain text.
const plain = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

describe('format helpers follow the language', () => {
  it('dates', () => {
    const iso = '2026-12-19T12:00:00Z';
    expect(formatDate(iso, 'en')).toBe('Dec 19, 2026');
    expect(formatDate(iso, 'es')).toBe('19 dic 2026');
    expect(formatDate(iso, 'es', 'long')).toBe('19 de diciembre de 2026');
  });

  it('times', () => {
    const d = new Date(2026, 11, 19, 15, 5);
    expect(plain(formatTime(d, 'en'))).toBe('03:05 PM');
    expect(formatTime(d, 'es')).toBe('15:05');
  });

  it('numbers and percentages', () => {
    expect(formatNumber(12345, 'en')).toBe('12,345');
    expect(formatNumber(12345, 'es')).toBe('12.345');
    expect(plain(formatPercent(0.5, 'en'))).toBe('50%');
    expect(plain(formatPercent(0.5, 'es'))).toBe('50 %');
  });

  it('relative times', () => {
    expect(formatRelative(ago(10), 'en', NOW)).toBe('now');
    expect(formatRelative(ago(3 * 3600), 'en', NOW)).toBe('3h ago');
    expect(formatRelative(ago(3 * 86400), 'en', NOW)).toBe('3d ago');
    expect(formatRelative(ago(86400), 'en', NOW)).toBe('yesterday');
    expect(plain(formatRelative(ago(3 * 3600), 'es', NOW))).toBe('hace 3 horas');
    expect(plain(formatRelative(ago(210 * 86400), 'es', NOW))).toBe('hace 7 meses');
    expect(formatRelative(ago(86400), 'es', NOW)).toBe('ayer');
    expect(formatRelative(ago(14 * 86400), 'en', NOW, 'long')).toBe('2 weeks ago');
    expect(formatRelative(ago(14 * 86400), 'es', NOW, 'long')).toBe('hace 2 semanas');
  });

  it('durations', () => {
    expect(plain(formatDuration(307, 'en'))).toBe('5m 07s');
    expect(plain(formatDuration(307, 'es'))).toBe('5 min 07 s');
    expect(plain(formatDuration(3900, 'en'))).toBe('1h 05m');
    expect(plain(formatDuration(42, 'en'))).toBe('42s');
    expect(plain(formatDuration(0, 'es'))).toBe('0 s');
  });

  it('file sizes', () => {
    expect(plain(formatMegabytes(12.34 * 1024 * 1024, 'en'))).toBe('12.3 MB');
    expect(plain(formatMegabytes(12.34 * 1024 * 1024, 'es'))).toBe('12,3 MB');
  });
});

describe('decimals and measures follow the language', () => {
  it('decimals', () => {
    expect(formatDecimal(1.5, 'en')).toBe('1.5');
    expect(formatDecimal(1.5, 'es')).toBe('1,5');
  });

  it('milliseconds become seconds from one second up', () => {
    expect(formatMillis(30, 'en')).toBe('30.0 ms');
    expect(formatMillis(4000, 'en')).toBe('4.0 s');
    expect(formatMillis(1250, 'es')).toBe('1,3 s');
  });

  it('gigabytes', () => {
    expect(formatGigabytes(4 * 1024 ** 3, 'en')).toBe('4.0 GB');
    expect(formatGigabytes(2.5 * 1024 ** 3, 'es')).toBe('2,5 GB');
  });
});
