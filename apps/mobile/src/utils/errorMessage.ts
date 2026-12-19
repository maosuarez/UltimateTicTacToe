// Maps a failure to a short readable message. Raw database or exception text
// never reaches the screen; callers log the detail to the console instead.
// Same classification as apps/desktop/src/utils/errorMessage.ts, with the text
// inline because mobile has no i18n yet (translate-mobile-app moves it).

export type ErrorKey = 'timeout' | 'offline' | 'generic';

export const ERROR_TEXT: Record<ErrorKey, string> = {
  timeout: 'The server took too long to answer. Check your connection and try again.',
  offline: 'Could not reach the server. Check your connection and try again.',
  generic: 'Something went wrong. Try again.',
};

const OFFLINE_TEXT = /failed to fetch|networkerror|network request failed|load failed|fetch failed|econnrefused|enotfound/i;
// "aborted": the request deadline in supabase.service cancels the fetch.
const TIMEOUT_TEXT = /timeout|timed out|etimedout|aborted|aborterror/i;
// 57014: Postgres statement timeout; 408/504: request or gateway timeout.
const TIMEOUT_CODES = new Set(['57014', '408', '504', 'ETIMEDOUT', 'request_timeout', 'hook_timeout']);
// Answers the player caused and can act on; their text is written for people.
const INTENDED_CODES = new Set([
  'USER_NOT_FOUND', 'invalid_credentials', 'user_already_exists', 'email_exists', 'weak_password', 'email_not_confirmed',
  'validation_failed', 'username_taken', 'over_request_rate_limit', 'over_email_send_rate_limit', 'signup_disabled',
]);

function field(err: unknown, key: string): unknown {
  return err !== null && typeof err === 'object' ? (err as Record<string, unknown>)[key] : undefined;
}

function messageOf(err: unknown): string {
  const m = field(err, 'message');
  return typeof m === 'string' ? m : typeof err === 'string' ? err : '';
}

export function errorKeyOf(err: unknown): ErrorKey {
  const code = String(field(err, 'code') ?? field(err, 'status') ?? '');
  const name = String(field(err, 'name') ?? '');
  const message = messageOf(err);
  if (name === 'TimeoutError' || name === 'AbortError' || TIMEOUT_CODES.has(code) || TIMEOUT_TEXT.test(message)) return 'timeout';
  if (OFFLINE_TEXT.test(message)) return 'offline';
  return 'generic';
}

/** Text safe to show: the intended message for answers the player can act on, otherwise a readable one. */
export function errorMessageOf(err: unknown): string {
  const code = String(field(err, 'code') ?? '');
  const message = messageOf(err);
  if (INTENDED_CODES.has(code) && message) return message;
  return ERROR_TEXT[errorKeyOf(err)];
}
