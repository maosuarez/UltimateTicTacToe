// Maps a failure to the i18n key of a short, readable message. Raw database or
// exception text never reaches the screen; callers keep the detail in the console.

export type ErrorKey = 'errors.timeout' | 'errors.offline' | 'errors.generic';

const ERROR_KEYS: readonly string[] = ['errors.timeout', 'errors.offline', 'errors.generic'];

export function isErrorKey(value: unknown): value is ErrorKey {
  return typeof value === 'string' && ERROR_KEYS.includes(value);
}

const OFFLINE_TEXT = /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet_disconnected|err_network|econnrefused|enotfound/i;
const TIMEOUT_TEXT = /timeout|timed out|etimedout/i;
// 57014: Postgres statement timeout; 408/504: request or gateway timeout.
const TIMEOUT_CODES = new Set(['57014', '408', '504', 'ETIMEDOUT']);

function field(err: unknown, key: string): unknown {
  return err !== null && typeof err === 'object' ? (err as Record<string, unknown>)[key] : undefined;
}

export function errorKeyOf(err: unknown): ErrorKey {
  const message = typeof field(err, 'message') === 'string' ? (field(err, 'message') as string) : typeof err === 'string' ? err : '';
  const code = String(field(err, 'code') ?? field(err, 'status') ?? '');
  const name = String(field(err, 'name') ?? '');

  if (name === 'TimeoutError' || name === 'AbortError' || TIMEOUT_CODES.has(code) || TIMEOUT_TEXT.test(message)) return 'errors.timeout';
  if (OFFLINE_TEXT.test(message) || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 'errors.offline';
  return 'errors.generic';
}
