import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '@/types/user.types';

const checkUsernameAvailable = vi.fn(async (_username: string) => true);
const updateProfile = vi.fn(async (_id: string, updates: Partial<UserProfile>): Promise<UserProfile> => ({
  ...baseProfile,
  ...updates,
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    profile: {
      checkUsernameAvailable: (username: string) => checkUsernameAvailable(username),
      updateProfile: (id: string, updates: Partial<UserProfile>) => updateProfile(id, updates),
    },
  },
}));

const { useUserStore } = await import('../userStore');

const baseProfile: UserProfile = {
  id: 'u1',
  username: 'old_handle',
  displayName: 'Legacy Name',
  avatarUrl: null,
  countryCode: null,
  bio: null,
  rating: 1200,
  createdAt: '',
  updatedAt: '',
};

beforeEach(() => {
  vi.clearAllMocks();
  useUserStore.setState({ profile: baseProfile });
});

describe('useUserStore.updateUsername', () => {
  it('sends username and displayName together', async () => {
    await useUserStore.getState().updateUsername('new_handle');

    expect(updateProfile).toHaveBeenCalledWith('u1', { username: 'new_handle', displayName: 'new_handle' });
  });

  it('keeps displayName identical to username in the store', async () => {
    updateProfile.mockResolvedValueOnce({ ...baseProfile, username: 'new_handle' });

    await useUserStore.getState().updateUsername('new_handle');

    const { profile } = useUserStore.getState();
    expect(profile?.username).toBe('new_handle');
    expect(profile?.displayName).toBe('new_handle');
  });

  it('leaves the profile untouched when the handle is taken', async () => {
    checkUsernameAvailable.mockResolvedValueOnce(false);

    await expect(useUserStore.getState().updateUsername('taken_handle')).rejects.toThrow('Username is already taken');

    expect(updateProfile).not.toHaveBeenCalled();
    expect(useUserStore.getState().profile).toEqual(baseProfile);
  });
});

describe('useUserStore.updateAvatarUrl', () => {
  it('persists a preset avatar selection and updates the store', async () => {
    await useUserStore.getState().updateAvatarUrl('preset:cyber-1');

    expect(updateProfile).toHaveBeenCalledWith('u1', { avatarUrl: 'preset:cyber-1' });
    expect(useUserStore.getState().profile?.avatarUrl).toBe('preset:cyber-1');
  });

  it('persists removing the avatar (null)', async () => {
    useUserStore.setState({ profile: { ...baseProfile, avatarUrl: 'preset:cyber-1' } });

    await useUserStore.getState().updateAvatarUrl(null);

    expect(updateProfile).toHaveBeenCalledWith('u1', { avatarUrl: null });
    expect(useUserStore.getState().profile?.avatarUrl).toBeNull();
  });

  it('is a no-op when the avatar is unchanged', async () => {
    await useUserStore.getState().updateAvatarUrl(null);

    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('rejects with a user-facing message on failure', async () => {
    updateProfile.mockRejectedValueOnce({ message: 'Network error' });

    await expect(useUserStore.getState().updateAvatarUrl('preset:cyber-2')).rejects.toThrow('Network error');
  });
});
