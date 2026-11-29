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
import { isUniqueViolation, validateUsername } from '@/utils/username';
import { toOAuthErrorCode } from '@/utils/oauthCallback';

interface UserStoreState {
  session: AuthSession | null;
  authChecked: boolean;
  isGuest: boolean;
  guestName: string | null;
  error: string | null;

  init: () => void;
  setSession: (session: AuthSession | null) => void;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  /** Resolves `true` if signed in immediately, `false` if the project requires email confirmation first. */
  signUp: (email: string, password: string, username: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  enterAsGuest: () => Promise<void>;
  resetPasswordForEmail: (email: string) => Promise<void>;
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
  /** Rejects with a user-facing message when the name is invalid or taken. */
  updateUsername: (profile: UserProfile, username: string) => Promise<void>;
  /** Rejects with a user-facing message on failure. `null` resets to sanitized-initials fallback. */
  updateAvatarUrl: (profile: UserProfile, avatarUrl: string | null) => Promise<void>;
}

function extractErrorCode(err: unknown): string | undefined {
  return (err as SupabaseError | undefined)?.code;
}

function extractErrorMessage(err: unknown): string {
  return (err as SupabaseError | undefined)?.message ?? 'Something went wrong.';
}

let initStarted = false;

export const useUserStore = create<UserStoreState>()(
  devtools(
    (set) => ({
      profileVersion: 0,
      session: null,
      authChecked: false,
      isGuest: false,
      guestName: null,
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
          const noRemember = localStorage.getItem('tricki_no_remember');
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
            set({ session, authChecked: true });
          } catch {
            set({ authChecked: true });
          }
        })();

        supabaseService.auth.onAuthStateChange((session) => set({ session }));
      },

      setSession: (session) => set({ session }),

      invalidateProfile: () => set((state) => ({ profileVersion: state.profileVersion + 1 })),

      updateUsername: async (profile, raw) => {
        const username = raw.trim();
        if (username === profile.username) return;
        const invalid = validateUsername(username);
        if (invalid) throw new Error(invalid);
        if (!(await supabaseService.profile.checkUsernameAvailable(username))) {
          throw new Error('Username is already taken');
        }
        try {
          await supabaseService.profile.updateProfile(profile.id, { username, displayName: username });
        } catch (err) {
          // The UNIQUE constraint still wins a race against the check above.
          throw new Error(isUniqueViolation(err) ? 'Username is already taken' : extractErrorMessage(err));
        }
        set((state) => ({ profileVersion: state.profileVersion + 1 }));
      },

      updateAvatarUrl: async (profile, avatarUrl) => {
        if (avatarUrl === profile.avatarUrl) return;
        try {
          await supabaseService.profile.updateProfile(profile.id, { avatarUrl });
        } catch (err) {
          throw new Error(extractErrorMessage(err));
        }
        set((state) => ({ profileVersion: state.profileVersion + 1 }));
      },

      signIn: async (email, password, rememberMe = true) => {
        set({ error: null });
        try {
          const session = await supabaseService.auth.signIn(email, password, rememberMe);
          set({ session, isGuest: false, guestName: null });
        } catch (err) {
          set({ error: extractErrorMessage(err) });
          throw err;
        }
      },

      signUp: async (email, password, username) => {
        set({ error: null });
        try {
          const session = await supabaseService.auth.signUp(email, password, username);
          if (!session) return false;
          set({ session, isGuest: false, guestName: null });
          return true;
        } catch (err) {
          set({ error: extractErrorMessage(err) });
          throw err;
        }
      },

      signOut: async () => {
        try {
          await supabaseService.auth.signOut();
        } catch {
          // Ignore sign-out errors — clear local state regardless
        }
        set({ session: null, isGuest: false, guestName: null });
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
          set({ session, isGuest: session.isAnonymous, guestName: null, authChecked: true });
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
          set({ error: extractErrorMessage(err) });
          throw err;
        }
      },

      updatePassword: async (newPassword) => {
        set({ error: null });
        try {
          await supabaseService.auth.updatePassword(newPassword);
        } catch (err) {
          set({ error: extractErrorMessage(err) });
          throw err;
        }
      },
    }),
    { name: 'UserStore' }
  )
);
