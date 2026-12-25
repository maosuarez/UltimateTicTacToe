const mockSignIn = jest.fn();
let mockConfigured = true;
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { auth: { signInAnonymously: () => mockSignIn() } },
  isSupabaseConfigured: () => mockConfigured,
}));

import { useUserStore } from '../userStore';

const anonymous = { userId: 'g1', email: '', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: true };
const user = () => useUserStore.getState();

beforeEach(() => {
  mockConfigured = true;
  mockSignIn.mockReset().mockResolvedValue(anonymous);
  user().enterAsGuest('Ana');
});

describe('guest session', () => {
  it('is not asked for on entering, so that a guest needs no connection', () => {
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(user()).toMatchObject({ isGuest: true, guestName: 'Ana', session: null });
  });

  it('is created once, and the player is still a guest with the chosen name', async () => {
    await Promise.all([user().ensureGuestSession(), user().ensureGuestSession()]);
    await user().ensureGuestSession();
    expect(mockSignIn).toHaveBeenCalledTimes(1);
    expect(user()).toMatchObject({ isGuest: true, guestName: 'Ana', session: anonymous });
  });

  it('can be asked for again after a failure', async () => {
    mockSignIn.mockRejectedValueOnce(new Error('offline'));
    await expect(user().ensureGuestSession()).rejects.toThrow('offline');
    await user().ensureGuestSession();
    expect(user().session).toEqual(anonymous);
  });

  it('is not created for an account or without a server', async () => {
    mockConfigured = false;
    await user().ensureGuestSession();
    mockConfigured = true;
    useUserStore.setState({ isGuest: false });
    await user().ensureGuestSession();
    expect(mockSignIn).not.toHaveBeenCalled();
  });
});
