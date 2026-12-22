// userStore.ts — Zustand store for auth/guest session state.
// Ported from apps/web/src/stores/userStore.ts (itself ported from
// apps/desktop/src/stores/userStore.ts) — same session/authChecked/guest
// slice, backed by this app's AsyncStorage-persisted Supabase client.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { OAuthProvider, OAuthErrorCode } from '../types/user.types';
import { supabaseService, isSupabaseConfigured, type AuthSession, type SupabaseError } from '../services/supabase.service';
import { toOAuthErrorCode } from '../utils/oauthCallback';
import { errorKeyOf, type ErrorKey } from '../utils/errorMessage';
import { USERNAME_TAKEN } from '../utils/authValidation';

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

  /** Provider whose in-app browser session is open (buttons disabled while set). */
  oauthPending: OAuthProvider | null;
  oauthError: OAuthErrorCode | null;
  /** Google/GitHub sign-in. Never throws; failures land in oauthError, cancel leaves no session. */
  signInWithOAuth: (provider: OAuthProvider) => Promise<void>;
}

function extractErrorKey(err: unknown): ErrorKey {
  console.warn('[auth] failed:', err);
  return errorKeyOf(err);
}

let initStarted = false;

export const useUserStore = create<UserStoreState>()(
  devtools(
    (set) => ({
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

      enterAsGuest: (name) => {
        set({ isGuest: true, guestName: name, session: null, authChecked: true });
      },
    }),
    { name: 'UserStore' }
  )
);
