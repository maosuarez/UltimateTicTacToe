// Client-side auth session hook. Session/guest state lives in `useUserStore`
// (shared by the App.tsx auth guard, LoginScreen and AccountScreen); this
// hook just bootstraps that store once and exposes it.
import { useEffect } from 'react';
import { isSupabaseConfigured, type AuthSession } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';
import type { ErrorKey } from '../utils/errorMessage';

interface AuthSessionState {
  session: AuthSession | null;
  loading: boolean;
  error: ErrorKey | null;
  configured: boolean;
  authChecked: boolean;
  isGuest: boolean;
  guestName: string | null;
  signIn: (identifier: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
  enterAsGuest: (name: string) => void;
}

export function useAuthSession(): AuthSessionState {
  const configured = isSupabaseConfigured();
  const {
    session,
    authChecked,
    isGuest,
    guestName,
    error,
    init,
    signIn,
    signUp,
    signOut,
    enterAsGuest,
  } = useUserStore();

  useEffect(() => {
    init();
  }, [init]);

  return {
    session,
    loading: !authChecked,
    error,
    configured,
    authChecked,
    isGuest,
    guestName,
    signIn,
    signUp,
    signOut,
    enterAsGuest,
  };
}
