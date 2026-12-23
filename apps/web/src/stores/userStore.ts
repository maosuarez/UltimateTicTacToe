// userStore.ts — Zustand store for auth/guest session state.
// Ported from apps/desktop/src/stores/userStore.ts (auth slice only — web keeps
// profile/stats/matches fetching in useCurrentUser, keyed off `session`, per
// that hook's existing design). Single source of truth for `session`,
// `authChecked`, and guest mode so AuthGuard, Sidebar and ViewLogin agree on
// whether the app is authenticated.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { UserProfile, OAuthProvider, OAuthErrorCode } from '@/types/user.types';
import { supabaseService, isSupabaseConfigured, type AuthSession, type SupabaseError } from '@/services/supabase.service';
import { useAvatarStore } from '@/stores/avatar.store';
import { useGameStore } from '@/stores/gameStore';
import { isUniqueViolation, validateUsername } from '@/utils/username';
import { appError, errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import { toOAuthErrorCode } from '@/utils/oauthCallback';

interface UserStoreState {
  session: AuthSession | null;
  authChecked: boolean;
  /** Always derived from `session.isAnonymous`. */
  isGuest: boolean;
  /** Profile username of the session user; `null` until loaded. */
  username: string | null;
  /** True after the last profile read for `username` failed; cleared by the next attempt. */
  usernameFailed: boolean;
  /** Key of the last auth failure; translated where it is shown. */
  error: ErrorKey | null;

  init: () => void;
  setSession: (session: AuthSession | null) => void;
  /** Loads `username` for the current session. Never throws. */
  loadUsername: () => Promise<void>;
  /** Reads the current rating from the profile; null for guests, signed-out users and failed reads. Never throws. */
  loadRating: () => Promise<number | null>;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  /** Resolves `true` if signed in immediately, `false` if the project requires email confirmation first. */
  signUp: (email: string, password: string, username: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Deletes the account for good. Rejects on failure, keeping the session; map it with `errorKeyOf`. */
  deleteAccount: () => Promise<void>;
  enterAsGuest: () => Promise<void>;
  resetPasswordForEmail: (email: string) => Promise<void>;
  resendConfirmation: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;

  /** Provider whose OAuth flow is in progress (buttons disabled while set). */
  oauthPending: OAuthProvider | null;
  oauthError: OAuthErrorCode | null;
  /** Starts provider sign-in; the page navigates away on success. Never throws. */
  signInWithOAuth: (provider: OAuthProvider) => Promise<void>;
  /** Links a provider to the current guest session (keeps auth.uid()). Never throws. */
  linkIdentity: (provider: OAuthProvider) => Promise<void>;
  /** Completes /auth/callback. Resolves `true` when a session was established. */
  completeOAuth: (url: string) => Promise<boolean>;
  clearOAuthError: () => void;

  /**
   * Bumped whenever server-side profile data (profile, stats, matches, ranking)
   * is known to have changed; useCurrentUser re-fetches when it moves.
   */
  profileVersion: number;
  invalidateProfile: () => void;
  /** Rejects with an error `errorKeyOf` maps when the name is invalid or taken. */
  updateUsername: (profile: UserProfile, username: string) => Promise<void>;
  /** Rejects on failure; map it with `errorKeyOf`. `null` resets to sanitized-initials fallback. */
  updateAvatarUrl: (profile: UserProfile, avatarUrl: string | null) => Promise<void>;
}

function extractErrorCode(err: unknown): string | undefined {
  return (err as SupabaseError | undefined)?.code;
}

let initStarted = false;
let usernameLoadingFor: string | null = null;

type SessionState = Pick<UserStoreState, 'session' | 'isGuest' | 'username' | 'usernameFailed'>;

/** State for a new session; the username survives a token refresh or identity link of the same user. */
function withSession(session: AuthSession | null): (state: UserStoreState) => SessionState {
  return (state) => ({
    session,
    isGuest: session?.isAnonymous ?? false,
    username: session && session.userId === state.session?.userId ? state.username : null,
    usernameFailed: session && session.userId === state.session?.userId ? state.usernameFailed : false,
  });
}

export const useUserStore = create<UserStoreState>()(
  devtools(
    (set, get) => ({
      profileVersion: 0,
      session: null,
      authChecked: false,
      isGuest: false,
      username: null,
      usernameFailed: false,
      error: null,
      oauthPending: null,
      oauthError: null,

      init: () => {
        if (initStarted) return;
        initStarted = true;

        if (!isSupabaseConfigured()) {
          set({ authChecked: true });
          return;
        }

        void (async () => {
          let noRemember: string | null = null;
          try {
            noRemember = localStorage.getItem('tricki_no_remember');
          } catch {
            // Blocked storage: treated as "remember".
          }
          if (noRemember === '1') {
            localStorage.removeItem('tricki_no_remember');
            try {
              await supabaseService.auth.signOut();
            } catch {
              // ignore — no active session to sign out of
            }
            set({ authChecked: true });
            return;
          }

          try {
            const session = await supabaseService.auth.getCurrentSession();
            set(withSession(session));
            set({ authChecked: true });
          } catch {
            set({ authChecked: true });
          }
        })();

        supabaseService.auth.onAuthStateChange((session) => set(withSession(session)));
      },

      setSession: (session) => set(withSession(session)),

      loadUsername: async () => {
        const userId = get().session?.userId;
        if (!userId || usernameLoadingFor === userId) return;
        usernameLoadingFor = userId;
        set({ usernameFailed: false });
        try {
          const { username } = await supabaseService.profile.getProfile(userId);
          if (get().session?.userId === userId) set({ username });
        } catch {
          // Callers show a neutral name and offer a retry; never the email.
          if (get().session?.userId === userId) set({ usernameFailed: true });
        } finally {
          if (usernameLoadingFor === userId) usernameLoadingFor = null;
        }
      },

      loadRating: async () => {
        const { session, isGuest } = get();
        if (!session || isGuest) return null;
        try {
          return (await supabaseService.profile.getProfile(session.userId)).rating;
        } catch {
          return null;
        }
      },

      invalidateProfile: () => set((state) => ({ profileVersion: state.profileVersion + 1 })),

      updateUsername: async (profile, raw) => {
        const username = raw.trim();
        if (username === profile.username) return;
        const invalid = validateUsername(username);
        if (invalid) throw appError(invalid === 'errors.username.length' ? 'username_length' : 'username_chars');
        if (!(await supabaseService.profile.checkUsernameAvailable(username))) {
          throw appError('username_taken');
        }
        try {
          await supabaseService.profile.updateProfile(profile.id, { username, displayName: username });
        } catch (err) {
          // The UNIQUE constraint still wins a race against the check above.
          throw isUniqueViolation(err) ? appError('username_taken') : err;
        }
        set((state) => ({ username, profileVersion: state.profileVersion + 1 }));
      },

      updateAvatarUrl: async (profile, avatarUrl) => {
        if (avatarUrl === profile.avatarUrl) return;
        try {
          await supabaseService.profile.updateProfile(profile.id, { avatarUrl });
        } catch (err) {
          throw err;
        }
        useAvatarStore.getState().remember(profile.id, avatarUrl);
        set((state) => ({ profileVersion: state.profileVersion + 1 }));
      },

      signIn: async (email, password, rememberMe = true) => {
        set({ error: null });
        try {
          const session = await supabaseService.auth.signIn(email, password, rememberMe);
          set(withSession(session));
        } catch (err) {
          set({ error: errorKeyOf(err) });
          throw err;
        }
      },

      signUp: async (email, password, username) => {
        set({ error: null });
        try {
          const session = await supabaseService.auth.signUp(email, password, username);
          if (!session) return false;
          set(withSession(session));
          return true;
        } catch (err) {
          set({ error: errorKeyOf(err) });
          throw err;
        }
      },

      signOut: async () => {
        try {
          await supabaseService.auth.signOut();
        } catch {
          // Ignore sign-out errors — clear local state regardless
        }
        // Also deletes its stored copy, so the next person doesn't find it.
        if (useGameStore.getState().mode === 'local') useGameStore.getState().resetGame();
        set(withSession(null));
      },

      deleteAccount: async () => {
        await supabaseService.auth.deleteAccount();
        if (useGameStore.getState().mode === 'local') useGameStore.getState().resetGame();
        set(withSession(null));
      },

      enterAsGuest: async () => {
        set({ error: null });
        try {
          const session = await supabaseService.auth.signInAnonymously();
          const profile = await supabaseService.profile.getProfile(session.userId);
          set(withSession(session));
          set({ username: profile.username, authChecked: true });
        } catch (err) {
          set({ error: errorKeyOf(err) });
          throw err;
        }
      },

      signInWithOAuth: async (provider) => {
        set({ oauthPending: provider, oauthError: null });
        try {
          await supabaseService.auth.signInWithOAuth(provider);
          // 'redirected': the browser is leaving; keep the buttons disabled.
        } catch (err) {
          set({ oauthPending: null, oauthError: toOAuthErrorCode(extractErrorCode(err)) });
        }
      },

      linkIdentity: async (provider) => {
        set({ oauthPending: provider, oauthError: null });
        try {
          await supabaseService.auth.linkIdentity(provider);
        } catch (err) {
          set({ oauthPending: null, oauthError: toOAuthErrorCode(extractErrorCode(err)) });
        }
      },

      completeOAuth: async (url) => {
        set({ oauthPending: null, oauthError: null });
        try {
          const session = await supabaseService.auth.completeOAuthCallback(url);
          set(withSession(session));
          set({ authChecked: true });
          return true;
        } catch (err) {
          set({ oauthError: toOAuthErrorCode(extractErrorCode(err)) });
          return false;
        }
      },

      clearOAuthError: () => set({ oauthError: null }),

      resetPasswordForEmail: async (email) => {
        set({ error: null });
        try {
          await supabaseService.auth.resetPasswordForEmail(email);
        } catch (err) {
          set({ error: errorKeyOf(err) });
          throw err;
        }
      },

      resendConfirmation: (email) => supabaseService.auth.resendConfirmation(email),

      updatePassword: async (newPassword) => {
        set({ error: null });
        try {
          await supabaseService.auth.updatePassword(newPassword);
        } catch (err) {
          set({ error: errorKeyOf(err) });
          throw err;
        }
      },
    }),
    { name: 'UserStore' }
  )
);
