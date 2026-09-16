// userStore.ts — Zustand store for auth/guest session state.
// Ported from apps/desktop/src/stores/userStore.ts (auth slice only — web keeps
// profile/stats/matches fetching in useCurrentUser, keyed off `session`, per
// that hook's existing design). Single source of truth for `session`,
// `authChecked`, and guest mode so AuthGuard, Sidebar and ViewLogin agree on
// whether the app is authenticated.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { supabaseService, isSupabaseConfigured, type AuthSession, type SupabaseError } from '@/services/supabase.service';

interface UserStoreState {
  session: AuthSession | null;
  authChecked: boolean;
  isGuest: boolean;
  guestName: string | null;
  error: string | null;

  init: () => void;
  setSession: (session: AuthSession | null) => void;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
  enterAsGuest: (name: string) => void;
}

function extractErrorMessage(err: unknown): string {
  return (err as SupabaseError | undefined)?.message ?? 'Something went wrong.';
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
          set({ session, isGuest: false, guestName: null });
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

      enterAsGuest: (name) => {
        set({ isGuest: true, guestName: name, session: null, authChecked: true });
      },
    }),
    { name: 'UserStore' }
  )
);
