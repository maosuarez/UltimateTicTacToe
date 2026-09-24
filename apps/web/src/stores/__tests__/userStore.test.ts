import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '@/types/user.types';

const updateProfile = vi.fn(async (_id: string, _updates: Partial<UserProfile>) => ({} as UserProfile));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    profile: {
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
