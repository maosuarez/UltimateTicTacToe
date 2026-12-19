const mockAuth = { signUp: jest.fn(), signIn: jest.fn() };
const mockProfile = { checkUsernameAvailable: jest.fn() };
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { get auth() { return mockAuth; }, get profile() { return mockProfile; } },
  isSupabaseConfigured: () => false,
}));

import { useUserStore } from '../userStore';
import { errorMessageOf } from '../../utils/errorMessage';

const session = { userId: 'u1', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false };

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  useUserStore.setState({ session: null, isGuest: false, guestName: null, error: null });
});

describe('mobile useUserStore sign-up', () => {
  it('stops at a taken username without creating the account', async () => {
    mockProfile.checkUsernameAvailable.mockResolvedValue(false);

    const result = await useUserStore.getState().signUp('a@x.com', 'secret-1', 'ann').catch((e: unknown) => e);

    expect(errorMessageOf(result)).toBe('Username is already taken');
    expect(mockAuth.signUp).not.toHaveBeenCalled();
    expect(useUserStore.getState()).toMatchObject({ session: null, error: 'Username is already taken' });
  });

  it('shows the same message when the name is lost to a race after the check', async () => {
    mockProfile.checkUsernameAvailable.mockResolvedValue(true);
    mockAuth.signUp.mockRejectedValue({ code: 'username_taken', message: 'Username is already taken' });

    await expect(useUserStore.getState().signUp('a@x.com', 'secret-1', 'ann')).rejects.toBeDefined();

    expect(useUserStore.getState().error).toBe('Username is already taken');
  });

  it('creates the account when the name is free', async () => {
    mockProfile.checkUsernameAvailable.mockResolvedValue(true);
    mockAuth.signUp.mockResolvedValue(session);

    await useUserStore.getState().signUp('a@x.com', 'secret-1', 'ann');

    expect(useUserStore.getState().session).toEqual(session);
  });

  it('signs in with whatever identifier it is given', async () => {
    mockAuth.signIn.mockResolvedValue(session);
    await useUserStore.getState().signIn('ann_x', 'secret-1');
    expect(mockAuth.signIn).toHaveBeenCalledWith('ann_x', 'secret-1');
  });
});
