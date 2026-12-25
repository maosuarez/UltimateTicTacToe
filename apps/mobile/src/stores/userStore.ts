// userStore.ts — Zustand store for auth/guest session state.
// Ported from apps/web/src/stores/userStore.ts (itself ported from
// apps/desktop/src/stores/userStore.ts) — same session/authChecked/guest
// slice, backed by this app's AsyncStorage-persisted Supabase client.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { OAuthProvider, OAuthErrorCode } from '../types/user.types';
import { supabaseService, isSupabaseConfigured, type AuthSession, type SupabaseError } from '../services/supabase.service';
import { toOAuthErrorCode } from '@ultimate-tricki/game-core';
import { errorKeyOf, type ErrorKey } from '../utils/errorMessage';
import { USERNAME_TAKEN, validateUsername } from '../utils/authValidation';

interface UserStoreState {
  session: AuthSession | null;
  authChecked: boolean;
  isGuest: boolean;
  guestName: string | null;
  error: ErrorKey | null;

  init: () => void;
  setSession: (session: AuthSession | null) => void;
  /** `identifier` is an email or a username. */
  signIn: (identifier: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Deletes the account for good. Rejects on failure, keeping the session. */
  deleteAccount: () => Promise<void>;
  enterAsGuest: (name: string) => void;
  /** Gives a guest the anonymous session that online play needs; entering as a guest works without a connection. Rejects when the server cannot be reached. */
  ensureGuestSession: () => Promise<void>;
  /** Renames the signed-in account. Rejects with the reason; the name stays as it was. */
  updateUsername: (username: string) => Promise<void>;
  /** Saves the avatar in the account, for every app. Rejects on failure. */
  updateAvatarUrl: (avatarUrl: string) => Promise<void>;

  /** Provider whose in-app browser session is open (buttons disabled while set). */
  oauthPending: OAuthProvider | null;
  oauthError: OAuthErrorCode | null;
  /** Links a provider to the signed-in account. Never throws, as `signInWithOAuth`; true when it was linked. */
  linkIdentity: (provider: OAuthProvider) => Promise<boolean>;
  /** Rejects with the reason; the password stays as it was. */
  updatePassword: (password: string) => Promise<void>;
  /** Google/GitHub sign-in. Never throws; failures land in oauthError, cancel leaves no session. */
  signInWithOAuth: (provider: OAuthProvider) => Promise<void>;
}

function extractErrorKey(err: unknown): ErrorKey {
  console.warn('[auth] failed:', err);
  return errorKeyOf(err);
}

let initStarted = false;
let guestSignIn: Promise<void> | null = null;

export const useUserStore = create<UserStoreState>()(
  devtools(
    (set, get) => ({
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

      signIn: async (identifier, password) => {
        set({ error: null });
        try {
          const session = await supabaseService.auth.signIn(identifier, password);
          set({ session, isGuest: false, guestName: null });
        } catch (err) {
          set({ error: extractErrorKey(err) });
          throw err;
        }
      },

      signUp: async (email, password, username) => {
        set({ error: null });
        try {
          // The profile check only gives a friendly answer early; the service still handles losing a race.
          if (!(await supabaseService.profile.checkUsernameAvailable(username))) {
            throw USERNAME_TAKEN;
          }
          const session = await supabaseService.auth.signUp(email, password, username);
          set({ session, isGuest: false, guestName: null });
        } catch (err) {
          set({ error: extractErrorKey(err) });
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

      deleteAccount: async () => {
        await supabaseService.auth.deleteAccount();
        set({ session: null, isGuest: false, guestName: null });
      },

      updateUsername: async (raw) => {
        const { session } = get();
        const username = raw.trim();
        const invalid = validateUsername(username);
        if (!session) throw { code: 'session_expired' };
        if (invalid) throw { code: invalid === 'errors.username.length' ? 'username_length' : 'username_chars' };
        if (!(await supabaseService.profile.checkUsernameAvailable(username))) throw USERNAME_TAKEN;
        try {
          await supabaseService.profile.updateProfile(session.userId, { username });
        } catch (err) {
          // The unique constraint still wins a race against the check above.
          throw (err as SupabaseError | undefined)?.code === '23505' ? USERNAME_TAKEN : err;
        }
      },

      updateAvatarUrl: async (avatarUrl) => {
        const { session } = get();
        if (!session) throw { code: 'session_expired' };
        await supabaseService.profile.updateProfile(session.userId, { avatarUrl });
      },

      signInWithOAuth: async (provider) => {
        set({ oauthPending: provider, oauthError: null });
        try {
          const outcome = await supabaseService.auth.signInWithOAuth(provider);
          const session = outcome === 'signed_in' ? await supabaseService.auth.getCurrentSession() : null;
          if (session) set({ session, isGuest: false, guestName: null });
          set({ oauthPending: null });
        } catch (err) {
          set({ oauthPending: null, oauthError: toOAuthErrorCode((err as SupabaseError | undefined)?.code) });
        }
      },

      linkIdentity: async (provider) => {
        set({ oauthPending: provider, oauthError: null });
        try {
          const outcome = await supabaseService.auth.linkIdentity(provider);
          set({ oauthPending: null });
          return outcome === 'signed_in';
        } catch (err) {
          set({ oauthPending: null, oauthError: toOAuthErrorCode((err as SupabaseError | undefined)?.code) });
          return false;
        }
      },

      updatePassword: (password) => supabaseService.auth.updatePassword(password),

      enterAsGuest: (name) => {
        set({ isGuest: true, guestName: name, session: null, authChecked: true });
      },

      ensureGuestSession: () => {
        const { session, isGuest } = get();
        if (session !== null || !isGuest || !isSupabaseConfigured()) return Promise.resolve();
        // One request at a time: each would create another account.
        guestSignIn ??= supabaseService.auth.signInAnonymously()
          .then((created) => { if (get().isGuest) set({ session: created }); })
          .finally(() => { guestSignIn = null; });
        return guestSignIn;
      },
    }),
    { name: 'UserStore' }
  )
);
