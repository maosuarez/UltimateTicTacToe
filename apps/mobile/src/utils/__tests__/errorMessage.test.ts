import en from '../../locales/en.json';
import es from '../../locales/es.json';
import { ERROR_KEYS, errorKeyOf, isErrorKey } from '../errorMessage';

const at = (dict: unknown, key: string): unknown => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], dict);

describe('errorKeyOf', () => {
  it.each([
    [{ name: 'TimeoutError', message: 'Request timed out' }, 'errors.timeout'],
    [{ name: 'AbortError', message: 'Aborted' }, 'errors.timeout'],
    [{ code: '57014', message: 'canceling statement due to statement timeout' }, 'errors.timeout'],
    [{ status: 504, message: 'Gateway' }, 'errors.timeout'],
    [new TypeError('Network request failed'), 'errors.offline'],
    [{ name: 'AuthRetryableFetchError', message: 'Failed to fetch' }, 'errors.offline'],
    [{ code: '42P01', message: 'relation "friendships" does not exist' }, 'errors.generic'],
    [{ code: 'PGRST301', message: 'JWT expired for role "authenticated" on relation public.profiles' }, 'errors.generic'],
    [new Error('TypeError: x is not a function'), 'errors.generic'],
    ['boom', 'errors.generic'],
    [undefined, 'errors.generic'],
  ])('classifies %j as %s', (err, key) => {
    expect(errorKeyOf(err)).toBe(key);
  });

  it.each([
    ['invalid_credentials', 'errors.auth.invalidCredentials'],
    ['user_already_exists', 'errors.auth.userExists'],
    ['email_exists', 'errors.auth.userExists'],
    ['weak_password', 'errors.auth.weakPassword'],
    ['email_not_confirmed', 'errors.auth.emailNotConfirmed'],
    ['over_request_rate_limit', 'errors.auth.rateLimit'],
    ['signup_disabled', 'errors.auth.signupDisabled'],
    ['same_password', 'errors.auth.samePassword'],
    ['session_expired', 'errors.auth.sessionExpired'],
    ['username_taken', 'errors.auth.usernameTaken'],
    ['USER_NOT_FOUND', 'errors.friends.userNotFound'],
  ])('maps the code %s to %s whatever its text says', (code, key) => {
    expect(errorKeyOf({ code, message: 'raw server text' })).toBe(key);
  });

  it('reads a unique violation as a duplicate only for friend requests', () => {
    expect(errorKeyOf({ code: '23505', message: 'duplicate key' })).toBe('errors.generic');
    expect(errorKeyOf({ code: '23505', message: 'duplicate key' }, { friends: true })).toBe('errors.friends.duplicate');
  });
});

describe('error keys', () => {
  it.each(ERROR_KEYS)('%s has text in both languages', (key) => {
    expect(isErrorKey(key)).toBe(true);
    expect(typeof at(en, key)).toBe('string');
    expect(typeof at(es, key)).toBe('string');
  });

  it('is not fooled by other strings', () => {
    expect(isErrorKey('errors.nothing')).toBe(false);
    expect(isErrorKey(undefined)).toBe(false);
  });
});
