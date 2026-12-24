// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUnlocked = vi.hoisted(() => vi.fn());
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { achievements: { getUserUnlocked: () => mockUnlocked(), getAll: async () => [] } },
  isSupabaseConfigured: () => true,
}));

import { useAchievementNewsStore } from '../achievementNews.store';
import { useUserStore } from '../userStore';

const news = () => useAchievementNewsStore.getState();
const has = (...ids: string[]) => mockUnlocked.mockResolvedValue(ids.map((achievementId) => ({ achievementId })));
const signIn = (userId: string, isAnonymous = false) => useUserStore.setState({ session: { userId, isAnonymous } as never });

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mockUnlocked.mockReset();
  useAchievementNewsStore.setState({ known: null, earned: [] });
  signIn('u1');
});

describe('news of achievements', () => {
  it('announces what the last match earned, never what the account already had', async () => {
    has('first_blood');
    await news().check();
    expect(news().earned).toEqual([]);
    has('first_blood', 'showtime');
    await news().check();
    await news().check();
    expect(news().earned).toEqual(['showtime']);
    news().dismiss();
    await news().check();
    expect(news().earned).toEqual([]);
  });

  it('starts again with another account, and asks nothing for a guest', async () => {
    has('first_blood');
    await news().check();
    signIn('u2');
    has('first_blood', 'showtime');
    await news().check();
    expect(news().earned).toEqual([]);
    signIn('g', true);
    mockUnlocked.mockClear();
    await news().check();
    expect(mockUnlocked).not.toHaveBeenCalled();
  });

  it('a failed check loses nothing', async () => {
    has();
    await news().check();
    mockUnlocked.mockRejectedValueOnce(new Error('offline'));
    await news().check();
    has('first_blood');
    await news().check();
    expect(news().earned).toEqual(['first_blood']);
  });
});
