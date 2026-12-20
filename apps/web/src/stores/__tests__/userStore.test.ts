import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '@/types/user.types';

const getProfile = vi.fn();
const signIn = vi.fn();
const checkUsernameAvailable = vi.fn();
const updateProfile = vi.fn(async (_id: string, _updates: Partial<UserProfile>) => ({} as UserProfile));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    auth: { signIn: (...a: unknown[]) => signIn(...a) },
    profile: {
      getProfile: (id: string) => getProfile(id),
      checkUsernameAvailable: (name: string) => checkUsernameAvailable(name),
      updateProfile: (id: string, updates: Partial<UserProfile>) => updateProfile(id, updates),
    },
  },
  isSupabaseConfigured: () => false,
}));

const { useUserStore } = await import('../userStore');

const baseProfile: UserProfile = {
  id: 'u1',
  username: 'handle',
  displayName: 'Handle',
  avatarUrl: null,
  countryCode: null,
  bio: null,
  rating: 1200,
  createdAt: '',
  updatedAt: '',
};

beforeEach(() => {
  vi.clearAllMocks();
  useUserStore.setState({ profileVersion: 0 });
});

describe('useUserStore.updateAvatarUrl', () => {
  it('persists a preset avatar selection and bumps profileVersion so useCurrentUser refetches', async () => {
    await useUserStore.getState().updateAvatarUrl(baseProfile, 'preset:mascot-1');

    expect(updateProfile).toHaveBeenCalledWith('u1', { avatarUrl: 'preset:mascot-1' });
    expect(useUserStore.getState().profileVersion).toBe(1);
  });

  it('persists removing the avatar (null)', async () => {
    await useUserStore.getState().updateAvatarUrl({ ...baseProfile, avatarUrl: 'preset:mascot-1' }, null);

    expect(updateProfile).toHaveBeenCalledWith('u1', { avatarUrl: null });
    expect(useUserStore.getState().profileVersion).toBe(1);
  });

  it('is a no-op when the avatar is unchanged', async () => {
    await useUserStore.getState().updateAvatarUrl(baseProfile, null);

    expect(updateProfile).not.toHaveBeenCalled();
    expect(useUserStore.getState().profileVersion).toBe(0);
  });

  it('rejects with a user-facing message on failure', async () => {
    updateProfile.mockRejectedValueOnce({ message: 'Network error' });

    await expect(useUserStore.getState().updateAvatarUrl(baseProfile, 'preset:mascot-2')).rejects.toThrow('Network error');
    expect(useUserStore.getState().profileVersion).toBe(0);
  });
});

describe('loadRating', () => {
  const session = { userId: 'u1', email: '', accessToken: 'jwt', refreshToken: '', expiresAt: 0, isAnonymous: false, emailConfirmed: true };

  it('reads the rating of the signed-in user from the profile', async () => {
    getProfile.mockResolvedValue({ ...baseProfile, rating: 1234 });
    useUserStore.setState({ session, isGuest: false });
    await expect(useUserStore.getState().loadRating()).resolves.toBe(1234);
    expect(getProfile).toHaveBeenCalledWith('u1');
  });

  it('is null for a guest, a signed-out user and a failed read, without throwing', async () => {
    useUserStore.setState({ session: { ...session, isAnonymous: true }, isGuest: true });
    await expect(useUserStore.getState().loadRating()).resolves.toBeNull();
    useUserStore.setState({ session: null, isGuest: false });
    await expect(useUserStore.getState().loadRating()).resolves.toBeNull();
    expect(getProfile).not.toHaveBeenCalled();
    useUserStore.setState({ session, isGuest: false });
    getProfile.mockRejectedValue(new Error('net'));
    await expect(useUserStore.getState().loadRating()).resolves.toBeNull();
  });
});

describe('useUserStore.loadUsername', () => {
  const session = { userId: 'u9', email: 'jane.doe@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, emailConfirmed: true, isAnonymous: false };

  it('flags a failed read, never fills the username, and clears the flag on retry', async () => {
    useUserStore.setState({ session, isGuest: false, username: null, usernameFailed: false });
    getProfile.mockRejectedValueOnce(new Error('offline'));
    await useUserStore.getState().loadUsername();
    expect(useUserStore.getState()).toMatchObject({ username: null, usernameFailed: true });

    getProfile.mockResolvedValueOnce({ ...baseProfile, id: 'u9', username: 'nova' });
    await useUserStore.getState().loadUsername();
    expect(useUserStore.getState()).toMatchObject({ username: 'nova', usernameFailed: false });
  });
});

describe('useUserStore errors', () => {
  it('keeps the key of a failed sign-in, not the provider text', async () => {
    signIn.mockRejectedValue({ code: 'invalid_credentials', message: 'Invalid login credentials' });
    await expect(useUserStore.getState().signIn('a@b.co', 'x')).rejects.toBeDefined();
    expect(useUserStore.getState().error).toBe('errors.auth.invalidCredentials');
  });

  it('rejects an invalid or taken username with a code the classifier knows', async () => {
    const { errorKeyOf } = await import('@/utils/errorMessage');
    const rejection = (name: string): Promise<unknown> => useUserStore.getState().updateUsername(baseProfile, name).catch((e: unknown) => e);
    expect(errorKeyOf(await rejection('ab'))).toBe('errors.username.length');
    expect(errorKeyOf(await rejection('9lives'))).toBe('errors.username.chars');
    checkUsernameAvailable.mockResolvedValue(false);
    expect(errorKeyOf(await rejection('taken_name'))).toBe('errors.auth.usernameTaken');
  });
});
