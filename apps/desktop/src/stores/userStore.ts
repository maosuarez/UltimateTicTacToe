// userStore.ts — Zustand store for the authenticated user's profile, stats, and global ranking.
// Follows the same devtools pattern as gameStore.ts.
// All Supabase access goes through supabaseService — never import @supabase/supabase-js here.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { UserProfile, UserStats, AuthSession, OAuthProvider, OAuthErrorCode } from '@/types/user.types';
import type { RankingEntry, SupabaseError } from '@/types/api.types';
import type { RemoteMatch } from '@/types/match.types';
import { supabaseService } from '@/services/supabase.service';
import { isUniqueViolation, validateUsername } from '@/utils/username';
import { toOAuthErrorCode } from '@/utils/oauthCallback';
import { cancelOAuthCallbackWait } from '@/services/native/deepLink.service';

interface UserStoreState {
  // Auth state
  session: AuthSession | null;
  authChecked: boolean;
  isGuest: boolean;
  guestName: string | null;
  /** A guest (or anyone) asked for the login page; the guest session stays alive underneath. */
  loginOpen: boolean;
  signOutDialogOpen: boolean;

  // Profile state
  profile: UserProfile | null;
  stats: UserStats | null;
  globalRanking: RankingEntry[];
  recentMatches: RemoteMatch[];
  isLoading: boolean;
  error: string | null;

  // Auth actions
  setSession: (session: AuthSession | null) => void;
  setAuthChecked: (checked: boolean) => void;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  /** Resolves `true` if signed in immediately, `false` if the project requires email confirmation first. */
  signUp: (email: string, password: string, username: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  enterAsGuest: () => Promise<void>;
  openLogin: () => void;
  /** Leaves the login page without touching the guest session. */
  closeLogin: () => void;
  requestSignOut: () => void;
  cancelSignOut: () => void;
  resetPasswordForEmail: (email: string) => Promise<void>;

  // OAuth (Google/GitHub) — never throw; failures land in oauthError.
  /** Provider whose browser round-trip is in progress. */
  oauthPending: OAuthProvider | null;
  oauthError: OAuthErrorCode | null;
  signInWithOAuth: (provider: OAuthProvider) => Promise<void>;
  /** Links a provider to the current guest session, keeping its auth.uid(). */
  linkIdentity: (provider: OAuthProvider) => Promise<void>;
  /** Abandons the browser round-trip and re-enables the buttons. */
  cancelOAuth: () => void;

  // Profile actions
  fetchProfile: (userId: string) => Promise<void>;
  fetchGlobalRanking: () => Promise<void>;
  fetchRecentMatches: (userId: string) => Promise<void>;
  /** Re-fetches profile/stats, recent matches, and ranking after a match is persisted. */
  refreshAfterMatch: (userId: string) => Promise<void>;
  /** Rejects with a user-facing message when the name is invalid or taken. */
  updateUsername: (username: string) => Promise<void>;
  /** Rejects with a user-facing message on failure. `null` resets to sanitized-initials fallback. */
  updateAvatarUrl: (avatarUrl: string | null) => Promise<void>;
  clearUser: () => void;
}

function extractErrorMessage(err: unknown): string {
  if (err !== null && typeof err === 'object' && 'message' in err) {
    const e = err as SupabaseError;
    return e.message;
  }
  return String(err);
}

function oauthErrorCodeOf(err: unknown): string | undefined {
  return err !== null && typeof err === 'object' && 'code' in err && typeof (err as SupabaseError).code === 'string'
    ? (err as SupabaseError).code
    : undefined;
}

// Applied when a real account takes over: no guest leftovers, and no stale guest profile.
const ACCOUNT_STATE: Partial<UserStoreState> = {
  isGuest: false,
  guestName: null,
  loginOpen: false,
  profile: null,
  stats: null,
  recentMatches: [],
};

export const useUserStore = create<UserStoreState>()(
  devtools(
    (set, get) => ({
      // Auth state
      session: null,
      authChecked: false,
      isGuest: false,
      guestName: null,
      loginOpen: false,
      signOutDialogOpen: false,

      // Profile state
      profile: null,
      stats: null,
      globalRanking: [],
      recentMatches: [],
      isLoading: false,
      error: null,
      oauthPending: null,
      oauthError: null,

      setSession: (session) => set({ session }),

      setAuthChecked: (authChecked) => set({ authChecked }),

      signIn: async (email, password, rememberMe) => {
        set({ isLoading: true, error: null });
        try {
          const session = await supabaseService.auth.signIn(email, password, rememberMe);
          set({ session, isLoading: false, ...ACCOUNT_STATE });
          await get().fetchProfile(session.userId);
        } catch (err) {
          set({ isLoading: false, error: extractErrorMessage(err) });
          throw err;
        }
      },

      signUp: async (email, password, username) => {
        set({ isLoading: true, error: null });
        try {
          const session = await supabaseService.auth.signUp(email, password, username);
          if (!session) {
            set({ isLoading: false });
            return false;
          }
          set({ session, isLoading: false, ...ACCOUNT_STATE });
          await get().fetchProfile(session.userId);
          return true;
        } catch (err) {
          set({ isLoading: false, error: extractErrorMessage(err) });
          throw err;
        }
      },

      signOut: async () => {
        try {
          await supabaseService.auth.signOut();
        } catch {
          // Ignore sign-out errors — clear local state regardless
        }
        get().clearUser();
        set({ session: null, isGuest: false, guestName: null, loginOpen: false, signOutDialogOpen: false });
      },

      enterAsGuest: async () => {
        set({ error: null });
        try {
          const session = await supabaseService.auth.signInAnonymously();
          const profile = await supabaseService.profile.getProfile(session.userId);
          set({ isGuest: true, guestName: profile.username, session, authChecked: true });
        } catch (err) {
          set({ error: extractErrorMessage(err) });
          throw err;
        }
      },

      openLogin: () => set({ loginOpen: true, error: null, oauthError: null }),

      closeLogin: () => {
        get().cancelOAuth();
        set({ loginOpen: false, error: null, oauthError: null });
      },

      requestSignOut: () => set({ signOutDialogOpen: true }),

      cancelSignOut: () => set({ signOutDialogOpen: false }),

      signInWithOAuth: async (provider) => {
        set({ oauthPending: provider, oauthError: null });
        try {
          const outcome = await supabaseService.auth.signInWithOAuth(provider);
          const session = outcome === 'signed_in' ? await supabaseService.auth.getCurrentSession() : null;
          if (session) {
            set({ session, ...ACCOUNT_STATE });
            await get().fetchProfile(session.userId);
          }
          set({ oauthPending: null });
        } catch (err) {
          set({ oauthPending: null, oauthError: toOAuthErrorCode(oauthErrorCodeOf(err)) });
        }
      },

      linkIdentity: async (provider) => {
        set({ oauthPending: provider, oauthError: null });
        try {
          const outcome = await supabaseService.auth.linkIdentity(provider);
          if (outcome === 'signed_in') {
            const session = await supabaseService.auth.getCurrentSession();
            if (session) {
              set({ session, isGuest: session.isAnonymous, guestName: session.isAnonymous ? get().guestName : null });
              await get().fetchProfile(session.userId);
            }
          }
          set({ oauthPending: null });
        } catch (err) {
          set({ oauthPending: null, oauthError: toOAuthErrorCode(oauthErrorCodeOf(err)) });
        }
      },

      cancelOAuth: () => {
        cancelOAuthCallbackWait();
        set({ oauthPending: null });
      },

      resetPasswordForEmail: async (email) => {
        set({ error: null });
        try {
          await supabaseService.auth.resetPasswordForEmail(email);
        } catch (err) {
          set({ error: extractErrorMessage(err) });
          throw err;
        }
      },

      fetchProfile: async (userId) => {
        set({ isLoading: true, error: null });
        try {
          const [profile, stats] = await Promise.all([
            supabaseService.profile.getProfile(userId),
            supabaseService.stats.getUserStats(userId),
          ]);
          set({ profile, stats, isLoading: false });
        } catch (err) {
          set({ isLoading: false, error: extractErrorMessage(err) });
        }
      },

      fetchGlobalRanking: async () => {
        set({ isLoading: true, error: null });
        try {
          const globalRanking = await supabaseService.stats.getGlobalRanking(10);
          set({ globalRanking, isLoading: false });
        } catch (err) {
          set({ isLoading: false, error: extractErrorMessage(err) });
        }
      },

      fetchRecentMatches: async (userId) => {
        try {
          const recentMatches = await supabaseService.matches.getUserMatches(userId, { limit: 5 });
          set({ recentMatches });
        } catch {
          // silent — recentMatches stays empty on failure
        }
      },

      refreshAfterMatch: async (userId) => {
        const { fetchProfile, fetchRecentMatches, fetchGlobalRanking } = get();
        await Promise.all([fetchProfile(userId), fetchRecentMatches(userId), fetchGlobalRanking()]);
      },

      updateUsername: async (raw) => {
        const { profile } = get();
        if (!profile) throw new Error('Not signed in');
        const username = raw.trim();
        if (username === profile.username) return;
        const invalid = validateUsername(username);
        if (invalid) throw new Error(invalid);
        if (!(await supabaseService.profile.checkUsernameAvailable(username))) {
          throw new Error('Username is already taken');
        }
        try {
          const updated = await supabaseService.profile.updateProfile(profile.id, { username, displayName: username });
          set({ profile: { ...updated, username, displayName: username } });
        } catch (err) {
          // The UNIQUE constraint still wins a race against the check above.
          throw new Error(isUniqueViolation(err) ? 'Username is already taken' : extractErrorMessage(err));
        }
      },

      updateAvatarUrl: async (avatarUrl) => {
        const { profile } = get();
        if (!profile) throw new Error('Not signed in');
        if (avatarUrl === profile.avatarUrl) return;
        try {
          const updated = await supabaseService.profile.updateProfile(profile.id, { avatarUrl });
          set({ profile: { ...updated, avatarUrl } });
        } catch (err) {
          throw new Error(extractErrorMessage(err));
        }
      },

      clearUser: () =>
        set({ profile: null, stats: null, globalRanking: [], recentMatches: [], error: null }),
    }),
    { name: 'UserStore' }
  )
);
