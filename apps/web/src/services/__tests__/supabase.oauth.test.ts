import { beforeEach, describe, expect, it, vi } from 'vitest';

// Two clients are created: the main (implicit) one and the PKCE OAuth one.
// Each createClient call gets its own auth mock; the options tell them apart.
const main = { setSession: vi.fn(), linkIdentity: vi.fn() };
const pkce = { signInWithOAuth: vi.fn(), exchangeCodeForSession: vi.fn() };
const createClient = vi.fn((_url: string, _key: string, opts?: { auth?: { flowType?: string } }) =>
  ({ auth: opts?.auth?.flowType === 'pkce' ? pkce : main }),
);
vi.mock('@supabase/supabase-js', () => ({ createClient }));
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');

const session = {
  access_token: 'at', refresh_token: 'rt', expires_at: 99,
  user: { id: 'u1', email: 'a@example.com', is_anonymous: false },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('supabaseService.auth OAuth', () => {
  it('signInWithOAuth starts PKCE sign-in with the /auth/callback redirect', async () => {
    pkce.signInWithOAuth.mockResolvedValue({ data: { url: 'https://p' }, error: null });

    await expect(supabaseService.auth.signInWithOAuth('github')).resolves.toBe('redirected');
    expect(pkce.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'github',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    const pkceOpts = createClient.mock.calls.find((c) => c[2]?.auth?.flowType === 'pkce')?.[2];
    expect(pkceOpts?.auth).toMatchObject({ flowType: 'pkce', autoRefreshToken: false, detectSessionInUrl: false });
  });

  it('maps a provider error to SupabaseError', async () => {
    pkce.signInWithOAuth.mockResolvedValue({ data: null, error: { code: 'provider_disabled', message: 'Provider disabled' } });

    await expect(supabaseService.auth.signInWithOAuth('google')).rejects.toMatchObject({
      code: 'provider_disabled', message: 'Provider disabled',
    });
  });

  it('exchanges a valid code and installs the session on the main client', async () => {
    pkce.exchangeCodeForSession.mockResolvedValue({ data: { session }, error: null });
    main.setSession.mockResolvedValue({ data: { session }, error: null });

    await expect(supabaseService.auth.completeOAuthCallback('http://x/auth/callback?code=abc')).resolves.toMatchObject({
      userId: 'u1', accessToken: 'at', isAnonymous: false,
    });
    expect(pkce.exchangeCodeForSession).toHaveBeenCalledWith('abc');
    expect(main.setSession).toHaveBeenCalledWith({ access_token: 'at', refresh_token: 'rt' });
  });

  it.each([
    ['2026-01-01T00:00:00Z', true],
    [undefined, false],
  ])('maps email_confirmed_at %s to emailConfirmed %s', async (email_confirmed_at, emailConfirmed) => {
    const data = { session: { ...session, user: { ...session.user, email_confirmed_at } } };
    pkce.exchangeCodeForSession.mockResolvedValue({ data, error: null });
    main.setSession.mockResolvedValue({ data, error: null });

    await expect(supabaseService.auth.completeOAuthCallback('http://x/auth/callback?code=abc')).resolves.toMatchObject({ emailConfirmed });
  });

  it('rejects an invalid or replayed code without installing a session', async () => {
    pkce.exchangeCodeForSession.mockResolvedValue({
      data: { session: null }, error: { code: 'bad_code_verifier', message: 'invalid flow state' },
    });

    await expect(supabaseService.auth.completeOAuthCallback('http://x/auth/callback?code=used')).rejects.toMatchObject({
      code: 'bad_code_verifier',
    });
    expect(main.setSession).not.toHaveBeenCalled();
  });

  it('surfaces provider errors from the callback URL', async () => {
    await expect(
      supabaseService.auth.completeOAuthCallback('http://x/auth/callback?error=access_denied&error_description=denied'),
    ).rejects.toMatchObject({ code: 'access_denied', message: 'denied' });
    expect(pkce.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it('rejects a callback with neither code nor tokens', async () => {
    await expect(supabaseService.auth.completeOAuthCallback('http://x/auth/callback')).rejects.toMatchObject({
      code: 'invalid_callback',
    });
  });

  it('installs implicit tokens returned by linkIdentity', async () => {
    main.setSession.mockResolvedValue({ data: { session }, error: null });

    await supabaseService.auth.completeOAuthCallback('http://x/auth/callback#access_token=at&refresh_token=rt');
    expect(main.setSession).toHaveBeenCalledWith({ access_token: 'at', refresh_token: 'rt' });
  });

  it('linkIdentity links on the main (current) session', async () => {
    main.linkIdentity.mockResolvedValue({ data: { url: 'https://p' }, error: null });

    await expect(supabaseService.auth.linkIdentity('google')).resolves.toBe('redirected');
    expect(main.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  });

  it('linkIdentity maps identity_already_exists', async () => {
    main.linkIdentity.mockResolvedValue({ data: null, error: { code: 'identity_already_exists', message: 'Identity is already linked' } });

    await expect(supabaseService.auth.linkIdentity('google')).rejects.toMatchObject({ code: 'identity_already_exists' });
  });
});
