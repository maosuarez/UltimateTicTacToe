// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appError, errorKeyOf, ERROR_KEYS, isErrorKey, type ErrorKey } from '../errorMessage';
import i18n, { setAppLanguage } from '@/services/i18n';

afterEach(() => vi.restoreAllMocks());

describe('errorKeyOf', () => {
  it.each([
    [{ code: '57014', message: 'canceling statement due to statement timeout' }],
    [{ code: '', message: 'Request timed out' }],
    [Object.assign(new Error('x'), { name: 'TimeoutError' })],
    [{ status: 504, message: 'Gateway' }],
  ])('maps %j to timeout', (err) => {
    expect(errorKeyOf(err)).toBe('errors.timeout');
  });

  it.each([
    [new TypeError('Failed to fetch')],
    [{ message: 'NetworkError when attempting to fetch resource.' }],
    [{ message: 'TypeError: Load failed' }],
  ])('maps %j to no connection', (err) => {
    expect(errorKeyOf(err)).toBe('errors.offline');
  });

  it('maps an offline browser to no connection whatever the error says', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(errorKeyOf({ message: 'boom' })).toBe('errors.offline');
  });

  it('never exposes raw database text', () => {
    const key = errorKeyOf({ code: '42501', message: 'new row violates row-level security policy for table "profiles"' });
    expect(key).toBe('errors.generic');
    expect(isErrorKey(key)).toBe(true);
  });

  it('recognises only its own keys', () => {
    expect(isErrorKey('errors.offline')).toBe(true);
    expect(isErrorKey('Username is already taken')).toBe(false);
  });
});

describe('errorKeyOf — service error codes', () => {
  const codes: Array<[string, ErrorKey]> = [
    ['invalid_credentials', 'errors.auth.invalidCredentials'],
    ['user_already_exists', 'errors.auth.userExists'],
    ['email_exists', 'errors.auth.userExists'],
    ['weak_password', 'errors.auth.weakPassword'],
    ['email_not_confirmed', 'errors.auth.emailNotConfirmed'],
    ['over_request_rate_limit', 'errors.auth.rateLimit'],
    ['over_email_send_rate_limit', 'errors.auth.rateLimit'],
    ['signup_disabled', 'errors.auth.signupDisabled'],
    ['email_address_invalid', 'errors.auth.emailInvalid'],
    ['same_password', 'errors.auth.samePassword'],
    ['session_expired', 'errors.auth.sessionExpired'],
    ['username_taken', 'errors.auth.usernameTaken'],
    ['username_length', 'errors.username.length'],
    ['username_chars', 'errors.username.chars'],
    ['USER_NOT_FOUND', 'errors.friends.userNotFound'],
  ];

  it.each(codes)('maps the code %s to %s', (code, key) => {
    expect(errorKeyOf({ code, message: 'raw provider text' })).toBe(key);
  });

  it('maps the app\'s own errors by their code', () => {
    expect(errorKeyOf(appError('username_taken'))).toBe('errors.auth.usernameTaken');
  });

  it('recognises older answers that carry only a message', () => {
    expect(errorKeyOf({ message: 'Invalid login credentials' })).toBe('errors.auth.invalidCredentials');
    expect(errorKeyOf({ message: 'User already registered' })).toBe('errors.auth.userExists');
    expect(errorKeyOf({ message: 'Email not confirmed' })).toBe('errors.auth.emailNotConfirmed');
  });

  it('reads a unique violation as a repeated friend request only for friend actions', () => {
    expect(errorKeyOf({ code: '23505', message: 'duplicate key' }, { friends: true })).toBe('errors.friends.duplicate');
    expect(errorKeyOf({ code: '23505', message: 'duplicate key' })).toBe('errors.generic');
  });

  it('falls back to the generic message for an unknown code, never the raw text', () => {
    const key = errorKeyOf({ code: 'something_new', message: 'Database exploded at row 7' });
    expect(key).toBe('errors.generic');
  });

  it('has a translation in both languages for every key, with no raw text', async () => {
    for (const lang of ['en', 'es'] as const) {
      await setAppLanguage(lang);
      for (const [, key] of codes) {
        expect(isErrorKey(key)).toBe(true);
        expect(i18n.t(key)).not.toBe(key);
      }
    }
    await setAppLanguage('en');
  });

  it('follows a language change for a key kept in state', async () => {
    const stored = errorKeyOf({ code: 'invalid_credentials' });
    expect(i18n.t(stored)).toBe('Incorrect email, username or password.');
    await setAppLanguage('es');
    expect(i18n.t(stored)).toBe('Correo, usuario o contraseña incorrectos.');
    await setAppLanguage('en');
  });
});

describe('errorKeyOf — messages of native commands', () => {
  it.each([
    ['invalid agent name (path not allowed): "../x"', 'errors.native.agentName'],
    ['invalid filename', 'errors.native.agentName'],
    ['agent "foo" not found: No such file', 'errors.native.agentMissing'],
    ['only .py files are supported', 'errors.native.pythonOnly'],
    ['failed to copy agent: permission denied', 'errors.native.file'],
    ['cannot determine home directory', 'errors.native.file'],
    ['model m1 is invalid: invalid model JSON: eof', 'errors.native.model'],
    ['match replay not found: abc', 'errors.native.replayMissing'],
    ['database error: no such table', 'errors.native.database'],
    ['Local tournaments require the desktop application.', 'errors.desktopOnly'],
    ['Device metrics are only available in the desktop application.', 'errors.desktopOnly'],
    ['a match worker panicked', 'errors.generic'],
  ])('maps "%s" to %s', (message, key) => {
    expect(errorKeyOf(message)).toBe(key);
    expect(errorKeyOf(new Error(message))).toBe(key);
  });

  it('has both translations for every key, including the native ones', async () => {
    for (const lang of ['en', 'es'] as const) {
      await setAppLanguage(lang);
      for (const key of ERROR_KEYS) expect(i18n.t(key)).not.toBe(key);
    }
    await setAppLanguage('en');
  });
});
