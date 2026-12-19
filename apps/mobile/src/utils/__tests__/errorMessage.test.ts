import { ERROR_TEXT, errorKeyOf, errorMessageOf } from '../errorMessage';

describe('errorKeyOf', () => {
  it.each([
    [{ name: 'TimeoutError', message: 'Request timed out' }, 'timeout'],
    [{ name: 'AbortError', message: 'Aborted' }, 'timeout'],
    [{ code: '57014', message: 'canceling statement due to statement timeout' }, 'timeout'],
    [{ status: 504, message: 'Gateway' }, 'timeout'],
    [new TypeError('Network request failed'), 'offline'],
    [{ name: 'AuthRetryableFetchError', message: 'Failed to fetch' }, 'offline'],
    [{ code: '42P01', message: 'relation "friendships" does not exist' }, 'generic'],
    ['boom', 'generic'],
    [undefined, 'generic'],
  ])('classifies %j as %s', (err, key) => {
    expect(errorKeyOf(err)).toBe(key);
  });
});

describe('errorMessageOf', () => {
  it('never returns raw database or exception text', () => {
    const raw = { code: 'PGRST301', message: 'JWT expired for role "authenticated" on relation public.profiles' };
    expect(errorMessageOf(raw)).toBe(ERROR_TEXT.generic);
    expect(errorMessageOf(new Error('TypeError: x is not a function'))).toBe(ERROR_TEXT.generic);
  });

  it('keeps messages written for the player', () => {
    expect(errorMessageOf({ code: 'USER_NOT_FOUND', message: 'No player named "ana"' })).toBe('No player named "ana"');
    expect(errorMessageOf({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe('Invalid login credentials');
  });

  it('still maps an intended code to a readable message when it carries no text', () => {
    expect(errorMessageOf({ code: 'invalid_credentials' })).toBe(ERROR_TEXT.generic);
  });
});
