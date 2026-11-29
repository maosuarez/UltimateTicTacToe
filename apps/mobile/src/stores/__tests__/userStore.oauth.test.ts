const mockAuth = { signInWithOAuth: jest.fn(), getCurrentSession: jest.fn() };
jest.mock('../../services/supabase.service', () => ({
  // Getter: the factory runs during the hoisted import, before mockAuth is initialised.
  supabaseService: { get auth() { return mockAuth; } },
  isSupabaseConfigured: () => false,
}));

import { useUserStore } from '../userStore';

const session = { userId: 'u1', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false };

beforeEach(() => {
  jest.clearAllMocks();
  useUserStore.setState({ session: null, isGuest: false, guestName: null, oauthPending: null, oauthError: null });
});

describe('mobile useUserStore OAuth', () => {
  it('stores the session after a successful sign-in and leaves guest mode', async () => {
    useUserStore.setState({ isGuest: true, guestName: 'Guest_7H2K' });
    mockAuth.signInWithOAuth.mockResolvedValue('signed_in');
    mockAuth.getCurrentSession.mockResolvedValue(session);

    await useUserStore.getState().signInWithOAuth('google');

    expect(useUserStore.getState()).toMatchObject({ session, isGuest: false, guestName: null, oauthPending: null });
  });

  it('cancel leaves the user unauthenticated with buttons re-enabled', async () => {
    mockAuth.signInWithOAuth.mockResolvedValue('cancelled');

    await useUserStore.getState().signInWithOAuth('github');

    expect(useUserStore.getState()).toMatchObject({ session: null, oauthPending: null, oauthError: null });
  });

  it('failure leaves the user unauthenticated with an error', async () => {
    mockAuth.signInWithOAuth.mockRejectedValue({ code: 'invalid_callback', message: 'x' });

    await useUserStore.getState().signInWithOAuth('github');

    expect(useUserStore.getState()).toMatchObject({ session: null, oauthPending: null, oauthError: 'invalid_callback' });
  });
});
