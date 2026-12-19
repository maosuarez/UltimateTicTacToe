import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = {
  signIn: vi.fn(), signUp: vi.fn(), signOut: vi.fn(async () => {}), signInAnonymously: vi.fn(),
  signInWithOAuth: vi.fn(), getCurrentSession: vi.fn(),
};
const profile = { getProfile: vi.fn(async (id: string) => ({ id, username: id === 'acc' ? 'real_name' : 'Guest_ABC123' })) };
const stats = { getUserStats: vi.fn(async (userId: string) => ({ userId })) };
vi.mock('@/services/supabase.service', () => ({ supabaseService: { auth, profile, stats } }));
vi.mock('@/services/native/deepLink.service', () => ({ cancelOAuthCallbackWait: vi.fn() }));

const { useUserStore } = await import('../userStore');

const guestSession = { userId: 'guest', email: 'g@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: true };
const accountSession = { ...guestSession, userId: 'acc', email: 'a@x.com', isAnonymous: false };
const guestState = () => ({
  session: guestSession, isGuest: true, guestName: 'Guest_ABC123',
  profile: { id: 'guest', username: 'Guest_ABC123' } as never, loginOpen: false,
});

beforeEach(() => {
  vi.clearAllMocks();
  useUserStore.setState({ ...guestState(), stats: null, recentMatches: [], error: null, oauthPending: null, oauthError: null });
});

function expectStillTheSameGuest(): void {
  const s = useUserStore.getState();
  expect(s).toMatchObject({ isGuest: true, guestName: 'Guest_ABC123', loginOpen: false });
  expect(s.session?.userId).toBe('guest');
  expect(auth.signOut).not.toHaveBeenCalled();
  expect(auth.signInAnonymously).not.toHaveBeenCalled();
}

describe('guest opening the login page', () => {
  it('opening keeps the guest session', () => {
    useUserStore.getState().openLogin();

    expect(useUserStore.getState().loginOpen).toBe(true);
    expect(useUserStore.getState()).toMatchObject({ isGuest: true, guestName: 'Guest_ABC123' });
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('signs in: account with loaded profile and no guest leftovers', async () => {
    useUserStore.getState().openLogin();
    auth.signIn.mockResolvedValue(accountSession);

    await useUserStore.getState().signIn('a@x.com', 'secret1');

    const s = useUserStore.getState();
    expect(s).toMatchObject({ isGuest: false, guestName: null, loginOpen: false });
    expect(s.session?.userId).toBe('acc');
    expect(s.profile?.id).toBe('acc');
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('cancelling returns to the same guest without touching auth', () => {
    useUserStore.getState().openLogin();

    useUserStore.getState().closeLogin();

    expectStillTheSameGuest();
  });

  it('a failed sign-in keeps the guest, and cancelling afterwards still does', async () => {
    useUserStore.getState().openLogin();
    auth.signIn.mockRejectedValue({ message: 'Invalid login credentials' });

    await expect(useUserStore.getState().signIn('a@x.com', 'wrong1')).rejects.toBeDefined();
    expect(useUserStore.getState().loginOpen).toBe(true);
    useUserStore.getState().closeLogin();

    expectStillTheSameGuest();
    expect(useUserStore.getState().profile?.id).toBe('guest');
  });

  it('registration awaiting email confirmation leaves the guest in place', async () => {
    useUserStore.getState().openLogin();
    auth.signUp.mockResolvedValue(null);

    await expect(useUserStore.getState().signUp('a@x.com', 'secret12', 'newbie')).resolves.toBe(false);
    expect(useUserStore.getState()).toMatchObject({ isGuest: true, loginOpen: true });
    useUserStore.getState().closeLogin();

    expectStillTheSameGuest();
  });

  it('registration that signs in immediately becomes the account', async () => {
    auth.signUp.mockResolvedValue(accountSession);

    await useUserStore.getState().signUp('a@x.com', 'secret12', 'real_name');

    expect(useUserStore.getState()).toMatchObject({ isGuest: false, guestName: null, loginOpen: false });
    expect(useUserStore.getState().profile?.id).toBe('acc');
  });

  it('OAuth success becomes the account', async () => {
    useUserStore.getState().openLogin();
    auth.signInWithOAuth.mockResolvedValue('signed_in');
    auth.getCurrentSession.mockResolvedValue(accountSession);

    await useUserStore.getState().signInWithOAuth('github');

    const s = useUserStore.getState();
    expect(s).toMatchObject({ isGuest: false, guestName: null, loginOpen: false, oauthPending: null });
    expect(s.profile?.id).toBe('acc');
  });

  it.each([
    ['fails', () => auth.signInWithOAuth.mockRejectedValue({ code: 'access_denied', message: 'x' })],
    ['is abandoned', () => auth.signInWithOAuth.mockResolvedValue('cancelled')],
  ])('an OAuth attempt that %s keeps the guest', async (_name, arrange) => {
    useUserStore.getState().openLogin();
    arrange();

    await useUserStore.getState().signInWithOAuth('google');
    useUserStore.getState().closeLogin();

    expectStillTheSameGuest();
  });

  it('cancelling while the browser round-trip runs stops it', () => {
    useUserStore.setState({ loginOpen: true, oauthPending: 'google' });

    useUserStore.getState().closeLogin();

    expect(useUserStore.getState().oauthPending).toBeNull();
    expectStillTheSameGuest();
  });
});

describe('sign-out confirmation state', () => {
  it('requesting opens the dialog, cancelling keeps the session', () => {
    useUserStore.getState().requestSignOut();
    expect(useUserStore.getState().signOutDialogOpen).toBe(true);

    useUserStore.getState().cancelSignOut();

    expect(useUserStore.getState().signOutDialogOpen).toBe(false);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('signing out clears the dialog and the login page', async () => {
    useUserStore.setState({ signOutDialogOpen: true, loginOpen: true });

    await useUserStore.getState().signOut();

    expect(useUserStore.getState()).toMatchObject({ session: null, isGuest: false, signOutDialogOpen: false, loginOpen: false });
  });
});
