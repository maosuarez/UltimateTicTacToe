// userStore.ts — Zustand store for auth/guest session state.
// Ported from apps/web/src/stores/userStore.ts (itself ported from
// apps/desktop/src/stores/userStore.ts) — same session/authChecked/guest
// slice, backed by this app's AsyncStorage-persisted Supabase client.

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { supabaseService, isSupabaseConfigured, type AuthSession, type SupabaseError } from '../services/supabase.service';

interface UserStoreState {
  session: AuthSession | null;
  authChecked: boolean;
  isGuest: boolean;
  guestName: string | null;
  error: string | null;

  init: () => void;
  setSession: (session: AuthSession | null) => void;
  signIn: (email: string, password: string) => Promise<void>;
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

      signIn: async (email, password) => {
        set({ error: null });
        try {
          const session = await supabaseService.auth.signIn(email, password);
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
