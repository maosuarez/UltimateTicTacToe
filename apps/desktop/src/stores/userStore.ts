// userStore.ts — Zustand store for the authenticated user's profile, stats, and global ranking.
// Follows the same devtools pattern as gameStore.ts.
// All Supabase access goes through supabaseService — never import @supabase/supabase-js here.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { UserProfile, UserStats, AuthSession, OAuthProvider, OAuthErrorCode } from '@/types/user.types';
import type { RankingEntry, SupabaseError } from '@/types/api.types';
import type { RemoteMatch } from '@/types/match.types';
import { supabaseService } from '@/services/supabase.service';
import { useAvatarStore } from '@/stores/avatar.store';
import { isUniqueViolation, validateUsername } from '@/utils/username';
import { toOAuthErrorCode } from '@/utils/oauthCallback';
import { cancelOAuthCallbackWait } from '@/services/native/deepLink.service';
import { appError, errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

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
  /** Sign-in and sign-up failures (validated provider messages). */
  error: string | null;
  /** The profile could not be loaded; stats failing alone does not set it. */
  profileError: ErrorKey | null;
  /** Stats failed on their own: the profile stays, the stats are shown as failed. */
  statsError: ErrorKey | null;
  rankingStatus: 'idle' | 'loading' | 'ready' | 'error';
  rankingError: ErrorKey | null;
  recentStatus: 'idle' | 'loading' | 'ready' | 'error';
  recentError: ErrorKey | null;

  // Auth actions
  setSession: (session: AuthSession | null) => void;
  setAuthChecked: (checked: boolean) => void;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  /** Resolves `true` if signed in immediately, `false` if the project requires email confirmation first. */
  signUp: (email: string, password: string, username: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Rejects with the reason; the account and the session stay as they were. */
  deleteAccount: () => Promise<void>;
  /** Rejects with the reason; the password stays as it was. */
  updatePassword: (password: string) => Promise<void>;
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
  fetchStats: (userId: string) => Promise<void>;
  fetchGlobalRanking: () => Promise<void>;
  fetchRecentMatches: (userId: string) => Promise<void>;
  /** Re-fetches profile/stats, recent matches, and ranking after a match is persisted. */
  refreshAfterMatch: (userId: string) => Promise<void>;
  /** Rejects with an error that `errorKeyOf` maps when the name is invalid or taken. */
  updateUsername: (username: string) => Promise<void>;
  /** Rejects on failure; map it with `errorKeyOf`. `null` resets to sanitized-initials fallback. */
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
  recentStatus: 'idle',
  recentError: null,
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
      profileError: null,
      statsError: null,
      rankingStatus: 'idle',
      rankingError: null,
      recentStatus: 'idle',
      recentError: null,
      oauthPending: null,
      oauthError: null,

      setSession: (session) => set({ session, isGuest: session?.isAnonymous ?? false }),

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

      deleteAccount: async () => {
        await supabaseService.auth.deleteAccount();
        get().clearUser();
        set({ session: null, isGuest: false, guestName: null });
      },

      updatePassword: (password) => supabaseService.auth.updatePassword(password),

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
        set({ isLoading: true, profileError: null });
        // Settled separately: a failing stats request must not discard the profile,
        // which online play needs for the username.
        const [profile, stats] = await Promise.allSettled([
          supabaseService.profile.getProfile(userId),
          supabaseService.stats.getUserStats(userId),
        ]);
        if (profile.status === 'rejected') {
          console.error('[userStore] fetchProfile failed:', profile.reason);
          set({ isLoading: false, profileError: errorKeyOf(profile.reason) });
          return;
        }
        if (stats.status === 'rejected') {
          console.error('[userStore] fetchStats failed:', stats.reason);
          set({ profile: profile.value, isLoading: false, statsError: errorKeyOf(stats.reason) });
          return;
        }
        set({ profile: profile.value, stats: stats.value, isLoading: false, statsError: null });
        // A guest restored after a restart still needs its name on screen.
        if (get().isGuest) set({ guestName: profile.value.username });
      },

      fetchStats: async (userId) => {
        set({ statsError: null });
        try {
          set({ stats: await supabaseService.stats.getUserStats(userId) });
        } catch (err) {
          console.error('[userStore] fetchStats failed:', err);
          set({ statsError: errorKeyOf(err) });
        }
      },

      fetchGlobalRanking: async () => {
        set({ rankingStatus: 'loading', rankingError: null });
        try {
          const globalRanking = await supabaseService.stats.getGlobalRanking(10);
          set({ globalRanking, rankingStatus: 'ready' });
        } catch (err) {
          console.error('[userStore] fetchGlobalRanking failed:', err);
          set({ rankingStatus: 'error', rankingError: errorKeyOf(err) });
        }
      },

      fetchRecentMatches: async (userId) => {
        set({ recentStatus: 'loading', recentError: null });
        try {
          const recentMatches = await supabaseService.matches.getUserMatches(userId, { limit: 5 });
          set({ recentMatches, recentStatus: 'ready' });
        } catch (err) {
          console.error('[userStore] fetchRecentMatches failed:', err);
          set({ recentStatus: 'error', recentError: errorKeyOf(err) });
        }
      },

      refreshAfterMatch: async (userId) => {
        const { fetchProfile, fetchRecentMatches, fetchGlobalRanking } = get();
        await Promise.all([fetchProfile(userId), fetchRecentMatches(userId), fetchGlobalRanking()]);
      },

      updateUsername: async (raw) => {
        const { profile } = get();
        if (!profile) throw appError('session_expired');
        const username = raw.trim();
        if (username === profile.username) return;
        const invalid = validateUsername(username);
        if (invalid) throw appError(invalid === 'errors.username.length' ? 'username_length' : 'username_chars');
        if (!(await supabaseService.profile.checkUsernameAvailable(username))) {
          throw appError('username_taken');
        }
        try {
          const updated = await supabaseService.profile.updateProfile(profile.id, { username, displayName: username });
          set({ profile: { ...updated, username, displayName: username } });
        } catch (err) {
          // The UNIQUE constraint still wins a race against the check above.
          if (isUniqueViolation(err)) throw appError('username_taken');
          console.error('[userStore] updateUsername failed:', err);
          throw err;
        }
      },

      updateAvatarUrl: async (avatarUrl) => {
        const { profile } = get();
        if (!profile) throw appError('session_expired');
        if (avatarUrl === profile.avatarUrl) return;
        try {
          const updated = await supabaseService.profile.updateProfile(profile.id, { avatarUrl });
          useAvatarStore.getState().remember(profile.id, avatarUrl);
          set({ profile: { ...updated, avatarUrl } });
        } catch (err) {
          console.error('[userStore] updateAvatarUrl failed:', err);
          throw err;
        }
      },

      clearUser: () =>
        set({ profile: null, stats: null, globalRanking: [], recentMatches: [], error: null, profileError: null, statsError: null, rankingStatus: 'idle', rankingError: null, recentStatus: 'idle', recentError: null }),
    }),
    { name: 'UserStore' }
  )
);
