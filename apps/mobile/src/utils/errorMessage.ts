// Maps a failure to the i18n key of a short, readable message. Raw database, provider or
// exception text never reaches the screen; callers log the detail and keep the key (not the
// translated text), so a message already on screen follows a language change.
// Same classification as apps/web/src/utils/errorMessage.ts.

export const ERROR_KEYS = [
  'errors.timeout',
  'errors.offline',
  'errors.generic',
  'errors.auth.invalidCredentials',
  'errors.auth.userExists',
  'errors.auth.weakPassword',
  'errors.auth.emailNotConfirmed',
  'errors.auth.rateLimit',
  'errors.auth.signupDisabled',
  'errors.auth.emailInvalid',
  'errors.auth.resetEmail',
  'errors.auth.samePassword',
  'errors.auth.sessionExpired',
  'errors.auth.usernameTaken',
  'errors.auth.identifierInvalid',
  'errors.auth.passwordShort6',
  'errors.auth.passwordShort8',
  'errors.username.length',
  'errors.username.chars',
  'errors.friends.userNotFound',
  'errors.friends.duplicate',
  'errors.account.activeMatch',
] as const;

export type ErrorKey = (typeof ERROR_KEYS)[number];

export function isErrorKey(value: unknown): value is ErrorKey {
  return typeof value === 'string' && (ERROR_KEYS as readonly string[]).includes(value);
}

const OFFLINE_TEXT = /failed to fetch|networkerror|network request failed|load failed|fetch failed|econnrefused|enotfound/i;
// "aborted": the request deadline in supabase.service cancels the fetch.
const TIMEOUT_TEXT = /timeout|timed out|etimedout|aborted|aborterror/i;
// 57014: Postgres statement timeout; 408/504: request or gateway timeout.
const TIMEOUT_CODES = new Set(['57014', '408', '504', 'ETIMEDOUT', 'request_timeout', 'hook_timeout']);

// Supabase Auth (GoTrue) error codes, plus the app's own.
const CODE_KEYS: Record<string, ErrorKey> = {
  invalid_credentials: 'errors.auth.invalidCredentials',
  user_already_exists: 'errors.auth.userExists',
  email_exists: 'errors.auth.userExists',
  weak_password: 'errors.auth.weakPassword',
  email_not_confirmed: 'errors.auth.emailNotConfirmed',
  over_request_rate_limit: 'errors.auth.rateLimit',
  over_email_send_rate_limit: 'errors.auth.rateLimit',
  over_sms_send_rate_limit: 'errors.auth.rateLimit',
  too_many_attempts: 'errors.auth.rateLimit',
  signup_disabled: 'errors.auth.signupDisabled',
  email_address_invalid: 'errors.auth.emailInvalid',
  same_password: 'errors.auth.samePassword',
  session_expired: 'errors.auth.sessionExpired',
  session_not_found: 'errors.auth.sessionExpired',
  refresh_token_not_found: 'errors.auth.sessionExpired',
  username_taken: 'errors.auth.usernameTaken',
  username_length: 'errors.username.length',
  username_chars: 'errors.username.chars',
  USER_NOT_FOUND: 'errors.friends.userNotFound',
  // Raised by the delete_my_account RPC.
  AM001: 'errors.account.activeMatch',
};

function field(err: unknown, key: string): unknown {
  return err !== null && typeof err === 'object' ? (err as Record<string, unknown>)[key] : undefined;
}

function messageOf(err: unknown): string {
  const m = field(err, 'message');
  return typeof m === 'string' ? m : typeof err === 'string' ? err : '';
}

export interface ErrorContext {
  /** A unique violation means "already requested" when it comes from a friend request. */
  friends?: boolean;
}

export function errorKeyOf(err: unknown, context: ErrorContext = {}): ErrorKey {
  const code = String(field(err, 'code') ?? field(err, 'status') ?? '');
  const name = String(field(err, 'name') ?? '');
  const message = messageOf(err);
  if (name === 'TimeoutError' || name === 'AbortError' || TIMEOUT_CODES.has(code) || TIMEOUT_TEXT.test(message)) return 'errors.timeout';
  if (OFFLINE_TEXT.test(message)) return 'errors.offline';
  if (Object.prototype.hasOwnProperty.call(CODE_KEYS, code)) return CODE_KEYS[code];
  if (context.friends && code === '23505') return 'errors.friends.duplicate';
  return 'errors.generic';
}
