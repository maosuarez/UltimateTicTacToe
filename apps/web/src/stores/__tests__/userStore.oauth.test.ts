import { beforeEach, describe, expect, it, vi } from 'vitest';

const signInWithOAuth = vi.fn();
const linkIdentity = vi.fn();
const completeOAuthCallback = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { auth: { signInWithOAuth, linkIdentity, completeOAuthCallback } },
  isSupabaseConfigured: () => false,
}));

const { useUserStore } = await import('../userStore');

const session = {
  userId: 'u1', email: 'a@example.com', accessToken: 'at', refreshToken: 'rt', expiresAt: 1, isAnonymous: false, emailConfirmed: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  useUserStore.setState({ session: null, isGuest: false, oauthPending: null, oauthError: null });
});

describe('useUserStore OAuth', () => {
  it('keeps the provider pending while the browser redirects', async () => {
    signInWithOAuth.mockResolvedValue('redirected');

    await useUserStore.getState().signInWithOAuth('google');

    expect(signInWithOAuth).toHaveBeenCalledWith('google');
    expect(useUserStore.getState().oauthPending).toBe('google');
    expect(useUserStore.getState().session).toBeNull();
  });

  it('a failure to start leaves the user unauthenticated and re-enables the buttons', async () => {
    signInWithOAuth.mockRejectedValue({ code: 'provider_disabled', message: 'x' });

    await useUserStore.getState().signInWithOAuth('github');

    expect(useUserStore.getState()).toMatchObject({ session: null, oauthPending: null, oauthError: 'failed' });
  });

  it('a cancelled callback leaves the user unauthenticated with a cancelled error', async () => {
    completeOAuthCallback.mockRejectedValue({ code: 'access_denied', message: 'denied' });

    await expect(useUserStore.getState().completeOAuth('http://x/auth/callback?error=access_denied')).resolves.toBe(false);
    expect(useUserStore.getState()).toMatchObject({ session: null, oauthError: 'cancelled' });
  });

  it('an invalid code leaves the user unauthenticated', async () => {
    completeOAuthCallback.mockRejectedValue({ code: 'bad_code_verifier', message: 'x' });

    await expect(useUserStore.getState().completeOAuth('http://x/auth/callback?code=used')).resolves.toBe(false);
    expect(useUserStore.getState()).toMatchObject({ session: null, oauthError: 'invalid_callback' });
  });

  it('a successful callback stores the session, clears guest mode and keeps the username', async () => {
    useUserStore.setState({ session: { ...session, isAnonymous: true }, isGuest: true, username: 'Guest_ABC123' });
    completeOAuthCallback.mockResolvedValue(session);

    await expect(useUserStore.getState().completeOAuth('http://x/auth/callback?code=ok')).resolves.toBe(true);
    expect(useUserStore.getState()).toMatchObject({ session, isGuest: false, username: 'Guest_ABC123', oauthError: null });
  });

  it('linking an identity already used elsewhere reports already_linked and keeps the guest session', async () => {
    const guest = { ...session, isAnonymous: true };
    useUserStore.setState({ session: guest, isGuest: true });
    linkIdentity.mockRejectedValue({ code: 'identity_already_exists', message: 'x' });

    await useUserStore.getState().linkIdentity('google');

    expect(useUserStore.getState()).toMatchObject({ session: guest, isGuest: true, oauthError: 'already_linked', oauthPending: null });
  });
});
