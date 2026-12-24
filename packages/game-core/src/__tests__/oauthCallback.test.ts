import { describe, expect, it } from 'vitest';
import { isOAuthCancellation, parseOAuthCallback, toOAuthErrorCode } from '../oauthCallback';

describe('parseOAuthCallback', () => {
  it('reads a PKCE code from the query', () => {
    expect(parseOAuthCallback('https://app/auth/callback?code=abc')).toEqual({ kind: 'code', code: 'abc' });
  });

  it('reads a code from a custom scheme URL', () => {
    expect(parseOAuthCallback('tricki://auth/callback?code=xyz')).toEqual({ kind: 'code', code: 'xyz' });
  });

  it('reads implicit tokens from the hash', () => {
    expect(parseOAuthCallback('tricki://auth/callback#access_token=a&refresh_token=r&type=bearer')).toEqual({
      kind: 'tokens', accessToken: 'a', refreshToken: 'r',
    });
  });

  it('prefers error_code and description over the bare error', () => {
    expect(
      parseOAuthCallback('https://app/auth/callback#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked'),
    ).toEqual({ kind: 'error', code: 'identity_already_exists', message: 'Identity is already linked' });
  });

  it('treats an error as an error even if a code is present', () => {
    expect(parseOAuthCallback('https://app/cb?error=access_denied&code=abc').kind).toBe('error');
  });

  it('is invalid without code, tokens or error', () => {
    expect(parseOAuthCallback('https://app/auth/callback')).toEqual({ kind: 'invalid' });
    expect(parseOAuthCallback('tricki://auth/callback#access_token=a')).toEqual({ kind: 'invalid' });
  });
});

describe('isOAuthCancellation', () => {
  it('recognizes provider denial and local cancellation', () => {
    expect(isOAuthCancellation('access_denied')).toBe(true);
    expect(isOAuthCancellation('oauth_cancelled')).toBe(true);
    expect(isOAuthCancellation('bad_code_verifier')).toBe(false);
  });

  it('maps a missing or replayed PKCE verifier to an invalid callback', () => {
    expect(toOAuthErrorCode('pkce_code_verifier_not_found')).toBe('invalid_callback');
    expect(toOAuthErrorCode('flow_state_not_found')).toBe('invalid_callback');
  });
});
