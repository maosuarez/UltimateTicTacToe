// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorKeyOf, isErrorKey } from '../errorMessage';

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
