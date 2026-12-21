// Maps a failure to the i18n key of a short, readable message. Raw database,
// provider or exception text never reaches the screen; callers keep the detail
// in the console and store the key (not the translated text) so a message
// already on screen follows a language change.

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
  'errors.auth.samePassword',
  'errors.auth.sessionExpired',
  'errors.auth.usernameTaken',
  'errors.auth.identifierInvalid',
  'errors.auth.passwordShort6',
  'errors.auth.passwordShort8',
  'errors.auth.passwordMismatch',
  'errors.username.length',
  'errors.username.chars',
  'errors.friends.userNotFound',
  'errors.friends.duplicate',
  'errors.native.file',
  'errors.native.agentName',
  'errors.native.agentMissing',
  'errors.native.pythonOnly',
  'errors.native.model',
  'errors.native.database',
  'errors.native.replayMissing',
  'errors.admin.notAdmin',
  'errors.desktopOnly',
] as const;

export type ErrorKey = (typeof ERROR_KEYS)[number];

export function isErrorKey(value: unknown): value is ErrorKey {
  return typeof value === 'string' && (ERROR_KEYS as readonly string[]).includes(value);
}

/** An error that carries a stable code, for failures raised by the app itself. */
export function appError(code: string): Error & { code: string } {
  return Object.assign(new Error(code), { code });
}

const OFFLINE_TEXT = /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet_disconnected|err_network|econnrefused|enotfound/i;
const TIMEOUT_TEXT = /timeout|timed out|etimedout/i;
// 57014: Postgres statement timeout; 408/504: request or gateway timeout.
const TIMEOUT_CODES = new Set(['57014', '408', '504', 'ETIMEDOUT']);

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
  NOT_ADMIN: 'errors.admin.notAdmin',
};

// Messages of commands in src-tauri, which answer with English text instead of a code.
const NATIVE_MESSAGES: ReadonlyArray<[RegExp, ErrorKey]> = [
  [/(requires?|only available in) the desktop|cannot be run in the browser/i, 'errors.desktopOnly'],
  [/invalid agent name|outside the agents directory|invalid filename/i, 'errors.native.agentName'],
  [/agent .* not found/i, 'errors.native.agentMissing'],
  [/only \.py files/i, 'errors.native.pythonOnly'],
  [/failed to (create|write|copy|read|open)|home directory|app data directory|agents directory/i, 'errors.native.file'],
  [/^model .* is invalid|invalid model|retired model|could not start model/i, 'errors.native.model'],
  [/match replay not found/i, 'errors.native.replayMissing'],
  [/database is not available|database error/i, 'errors.native.database'],
];

// Older Supabase versions answer without a code, only with this text.
const MESSAGE_KEYS: ReadonlyArray<[RegExp, ErrorKey]> = [
  [/invalid login credentials/i, 'errors.auth.invalidCredentials'],
  [/user already registered|already been registered/i, 'errors.auth.userExists'],
  [/email not confirmed/i, 'errors.auth.emailNotConfirmed'],
  [/rate limit|too many requests/i, 'errors.auth.rateLimit'],
  [/password should be|weak password/i, 'errors.auth.weakPassword'],
  [/signups? not allowed|signup is disabled/i, 'errors.auth.signupDisabled'],
  [/should be different from the old password/i, 'errors.auth.samePassword'],
];

function field(err: unknown, key: string): unknown {
  return err !== null && typeof err === 'object' ? (err as Record<string, unknown>)[key] : undefined;
}

export interface ErrorContext {
  /** A unique violation means "already requested" when it comes from a friend request. */
  friends?: boolean;
}

export function errorKeyOf(err: unknown, context: ErrorContext = {}): ErrorKey {
  const message = typeof field(err, 'message') === 'string' ? (field(err, 'message') as string) : typeof err === 'string' ? err : '';
  const code = String(field(err, 'code') ?? field(err, 'status') ?? '');
  const name = String(field(err, 'name') ?? '');

  if (name === 'TimeoutError' || name === 'AbortError' || TIMEOUT_CODES.has(code) || TIMEOUT_TEXT.test(message)) return 'errors.timeout';
  if (OFFLINE_TEXT.test(message) || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 'errors.offline';
  if (Object.prototype.hasOwnProperty.call(CODE_KEYS, code)) return CODE_KEYS[code];
  if (context.friends && code === '23505') return 'errors.friends.duplicate';
  for (const [pattern, key] of MESSAGE_KEYS) if (pattern.test(message)) return key;
  for (const [pattern, key] of NATIVE_MESSAGES) if (pattern.test(message)) return key;
  return 'errors.generic';
}
