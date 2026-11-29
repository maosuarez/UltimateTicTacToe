import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = { signInWithOAuth: vi.fn(), linkIdentity: vi.fn(), getCurrentSession: vi.fn() };
const profile = { getProfile: vi.fn(async () => ({ id: 'u1', username: 'octocat' })) };
const stats = { getUserStats: vi.fn(async () => ({ userId: 'u1' })) };
vi.mock('@/services/supabase.service', () => ({ supabaseService: { auth, profile, stats } }));
const cancelOAuthCallbackWait = vi.fn();
vi.mock('@/services/native/deepLink.service', () => ({ cancelOAuthCallbackWait }));

const { useUserStore } = await import('../userStore');

const session = { userId: 'u1', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false };

beforeEach(() => {
  vi.clearAllMocks();
  useUserStore.setState({ session: null, isGuest: false, guestName: null, oauthPending: null, oauthError: null });
});

describe('desktop useUserStore OAuth', () => {
  it('stores the session and profile after a successful round-trip', async () => {
    auth.signInWithOAuth.mockResolvedValue('signed_in');
    auth.getCurrentSession.mockResolvedValue(session);

    await useUserStore.getState().signInWithOAuth('github');

    expect(useUserStore.getState()).toMatchObject({ session, oauthPending: null, oauthError: null });
    expect(profile.getProfile).toHaveBeenCalledWith('u1');
  });

  it('a cancelled round-trip leaves the user unauthenticated with buttons re-enabled', async () => {
    auth.signInWithOAuth.mockResolvedValue('cancelled');

    await useUserStore.getState().signInWithOAuth('google');

    expect(useUserStore.getState()).toMatchObject({ session: null, oauthPending: null, oauthError: null });
    expect(auth.getCurrentSession).not.toHaveBeenCalled();
  });

  it('a failed exchange leaves the user unauthenticated with an error', async () => {
    auth.signInWithOAuth.mockRejectedValue({ code: 'bad_code_verifier', message: 'x' });

    await useUserStore.getState().signInWithOAuth('google');

    expect(useUserStore.getState()).toMatchObject({ session: null, oauthPending: null, oauthError: 'invalid_callback' });
  });

  it('cancelOAuth abandons the wait', () => {
    useUserStore.setState({ oauthPending: 'google' });

    useUserStore.getState().cancelOAuth();

    expect(cancelOAuthCallbackWait).toHaveBeenCalled();
    expect(useUserStore.getState().oauthPending).toBeNull();
  });

  it('linking a guest clears guest mode but keeps the same user id', async () => {
    useUserStore.setState({ session: { ...session, isAnonymous: true }, isGuest: true, guestName: 'Guest_ABC123' });
    auth.linkIdentity.mockResolvedValue('signed_in');
    auth.getCurrentSession.mockResolvedValue(session);

    await useUserStore.getState().linkIdentity('google');

    expect(useUserStore.getState()).toMatchObject({ session: { userId: 'u1', isAnonymous: false }, isGuest: false, guestName: null });
  });

  it('identity already linked keeps the guest session unchanged', async () => {
    const guest = { ...session, isAnonymous: true };
    useUserStore.setState({ session: guest, isGuest: true, guestName: 'Guest_ABC123' });
    auth.linkIdentity.mockRejectedValue({ code: 'identity_already_exists', message: 'x' });

    await useUserStore.getState().linkIdentity('google');

    expect(useUserStore.getState()).toMatchObject({ session: guest, isGuest: true, guestName: 'Guest_ABC123', oauthError: 'already_linked' });
  });
});
