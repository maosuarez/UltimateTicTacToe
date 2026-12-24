// oauthCallback.ts — Pure parser for OAuth redirect URLs (add-oauth-social-login).
// Supabase returns to the app with one of:
//   ?code=…                                   (PKCE sign-in)
//   #access_token=…&refresh_token=…           (implicit; used by linkIdentity on the main client)
//   ?error=…&error_description=… or in hash   (denied / failed / identity already linked)
// Works for http(s) and custom schemes (tricki://auth/callback, exp://…).

export type OAuthCallback =
  | { kind: 'code'; code: string }
  | { kind: 'tokens'; accessToken: string; refreshToken: string }
  | { kind: 'error'; code: string; message: string }
  | { kind: 'invalid' };

function paramsOf(url: string): URLSearchParams {
  const merged = new URLSearchParams();
  const hashIdx = url.indexOf('#');
  const beforeHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const hash = hashIdx >= 0 ? url.slice(hashIdx + 1) : '';
  const queryIdx = beforeHash.indexOf('?');
  const query = queryIdx >= 0 ? beforeHash.slice(queryIdx + 1) : '';
  for (const part of [query, hash]) {
    new URLSearchParams(part).forEach((value, key) => {
      if (!merged.has(key)) merged.set(key, value);
    });
  }
  return merged;
}

export function parseOAuthCallback(url: string): OAuthCallback {
  const p = paramsOf(url);
  const error = p.get('error');
  if (error) {
    return {
      kind: 'error',
      code: p.get('error_code') ?? error,
      message: p.get('error_description') ?? error,
    };
  }
  const code = p.get('code');
  if (code) return { kind: 'code', code };
  const accessToken = p.get('access_token');
  const refreshToken = p.get('refresh_token');
  if (accessToken && refreshToken) return { kind: 'tokens', accessToken, refreshToken };
  return { kind: 'invalid' };
}

/** Provider-side cancellation/denial codes that should read as "cancelled", not as a failure. */
export function isOAuthCancellation(code: string): boolean {
  return code === 'access_denied' || code === 'oauth_cancelled';
}

/** Maps a SupabaseError code (or URL error code) to a user-facing OAuth error category. */
export function toOAuthErrorCode(code: string | undefined): 'cancelled' | 'already_linked' | 'invalid_callback' | 'failed' {
  if (!code) return 'failed';
  if (isOAuthCancellation(code)) return 'cancelled';
  if (code === 'identity_already_exists') return 'already_linked';
  if (code === 'invalid_callback' || code === 'bad_code_verifier' || code === 'flow_state_not_found'
    || code === 'flow_state_expired' || code === 'pkce_code_verifier_not_found' || code === 'bad_oauth_callback' || code === 'bad_oauth_state') {
    return 'invalid_callback';
  }
  return 'failed';
}
