import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthSession } from '@/services/supabase.service';

let emit: (session: AuthSession | null) => void = () => {};
const getCurrentSession = vi.fn();
const getProfile = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    auth: {
      getCurrentSession,
      signIn: vi.fn(async () => registered),
      onAuthStateChange: (cb: typeof emit) => { emit = cb; },
    },
    profile: { getProfile },
  },
  isSupabaseConfigured: () => true,
}));

const guest: AuthSession = {
  userId: 'g1', email: '', accessToken: 'at', refreshToken: 'rt', expiresAt: 1, isAnonymous: true, emailConfirmed: false,
};
const registered: AuthSession = { ...guest, userId: 'u1', email: 'a@example.com', isAnonymous: false, emailConfirmed: true };

let useUserStore: typeof import('../userStore').useUserStore;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.resetModules();
  getProfile.mockResolvedValue({ username: 'Guest_ABC123' });
  ({ useUserStore } = await import('../userStore'));
});

describe('useUserStore session', () => {
  it.each([['guest', guest, true], ['registered', registered, false], ['missing', null, false]])(
    'derives isGuest when init restores a %s session',
    async (_name, session, isGuest) => {
      getCurrentSession.mockResolvedValue(session);
      useUserStore.getState().init();
      await vi.waitFor(() => expect(useUserStore.getState().authChecked).toBe(true));
      expect(useUserStore.getState()).toMatchObject({ session, isGuest });
    },
  );

  it('stays a guest after a token refresh, and stops being one after linking an identity', async () => {
    getCurrentSession.mockResolvedValue(guest);
    useUserStore.getState().init();
    await vi.waitFor(() => expect(useUserStore.getState().authChecked).toBe(true));
    await useUserStore.getState().loadUsername();

    emit({ ...guest, accessToken: 'at2' });
    expect(useUserStore.getState()).toMatchObject({ isGuest: true, username: 'Guest_ABC123' });

    emit({ ...guest, email: 'a@example.com', isAnonymous: false, emailConfirmed: true });
    expect(useUserStore.getState()).toMatchObject({ isGuest: false, username: 'Guest_ABC123' });
  });

  it('drops the username when another user signs in', async () => {
    useUserStore.getState().setSession(guest);
    await useUserStore.getState().loadUsername();
    await useUserStore.getState().signIn('a@example.com', 'pw');
    expect(useUserStore.getState()).toMatchObject({ session: registered, isGuest: false, username: null });
  });

  it('ignores a username that arrives after the user changed, and a failed load', async () => {
    let resolve: (p: { username: string }) => void = () => {};
    getProfile.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    useUserStore.getState().setSession(guest);
    const pending = useUserStore.getState().loadUsername();
    useUserStore.getState().setSession(registered);
    resolve({ username: 'Guest_ABC123' });
    await pending;
    expect(useUserStore.getState().username).toBeNull();

    getProfile.mockRejectedValueOnce(new Error('offline'));
    await expect(useUserStore.getState().loadUsername()).resolves.toBeUndefined();
    expect(useUserStore.getState().username).toBeNull();
  });
});
