import { beforeEach, describe, expect, it, vi } from 'vitest';
import { errorKeyOf } from '@/utils/errorMessage';
import type { UserProfile, UserStats } from '@/types/user.types';
import type { RankingEntry } from '@/types/api.types';

const checkUsernameAvailable = vi.fn(async (_username: string) => true);
const getProfile = vi.fn(async (_id: string): Promise<UserProfile> => baseProfile);
const getUserStats = vi.fn(async (_id: string): Promise<UserStats> => baseStats);
const getGlobalRanking = vi.fn(async (_limit: number): Promise<RankingEntry[]> => []);
const updateProfile = vi.fn(async (_id: string, updates: Partial<UserProfile>): Promise<UserProfile> => ({
  ...baseProfile,
  ...updates,
}));
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    stats: {
      getUserStats: (id: string) => getUserStats(id),
      getGlobalRanking: (limit: number) => getGlobalRanking(limit),
    },
    profile: {
      getProfile: (id: string) => getProfile(id),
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

const baseStats: UserStats = {
  userId: 'u1', totalMatches: 10, wins: 6, losses: 3, draws: 1, winStreak: 2, bestWinStreak: 4,
  totalMoves: 100, averageMoveTimeMs: 1000, lastMatchAt: null, updatedAt: '',
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  useUserStore.setState({ profile: baseProfile, stats: null, profileError: null, statsError: null, rankingStatus: 'idle', rankingError: null });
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

    await expect(useUserStore.getState().updateUsername('taken_handle')).rejects.toMatchObject({ code: 'username_taken' });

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

  it('rejects with an error that maps to a readable key, never raw text', async () => {
    updateProfile.mockRejectedValueOnce({ message: 'Network error' });

    const err = await useUserStore.getState().updateAvatarUrl('preset:cyber-2').catch((e: unknown) => e);
    expect(errorKeyOf(err)).toBe('errors.generic');
  });

  it('never leaks raw database text on a failed username save', async () => {
    updateProfile.mockRejectedValueOnce({ code: '42501', message: 'new row violates row-level security policy' });

    const err = await useUserStore.getState().updateUsername('other_handle').catch((e: unknown) => e);
    expect(errorKeyOf(err)).toBe('errors.generic');
  });
});

describe('useUserStore.fetchProfile', () => {
  it('keeps the profile when only the stats request fails, and flags the stats as failed', async () => {
    useUserStore.setState({ profile: null });
    getUserStats.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await useUserStore.getState().fetchProfile('u1');

    const state = useUserStore.getState();
    expect(state.profile).toEqual(baseProfile);
    expect(state.stats).toBeNull();
    expect(state.statsError).toBe('errors.offline');
    expect(state.profileError).toBeNull();
    expect(state.isLoading).toBe(false);
  });

  it('retries only the stats and clears the failure', async () => {
    useUserStore.setState({ statsError: 'errors.offline' });

    await useUserStore.getState().fetchStats('u1');

    expect(getProfile).not.toHaveBeenCalled();
    expect(useUserStore.getState().stats).toEqual(baseStats);
    expect(useUserStore.getState().statsError).toBeNull();
  });

  it('reports a failed profile with a readable key', async () => {
    useUserStore.setState({ profile: null });
    getProfile.mockRejectedValueOnce({ code: '57014', message: 'canceling statement due to statement timeout' });

    await useUserStore.getState().fetchProfile('u1');

    expect(useUserStore.getState().profile).toBeNull();
    expect(useUserStore.getState().profileError).toBe('errors.timeout');
  });
});

describe('useUserStore.fetchGlobalRanking', () => {
  it('moves from loading to ready, and to error with a key on failure', async () => {
    await useUserStore.getState().fetchGlobalRanking();
    expect(useUserStore.getState().rankingStatus).toBe('ready');

    getGlobalRanking.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await useUserStore.getState().fetchGlobalRanking();
    expect(useUserStore.getState().rankingStatus).toBe('error');
    expect(useUserStore.getState().rankingError).toBe('errors.offline');
  });
});
