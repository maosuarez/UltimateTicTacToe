'use client';

import { useEffect } from 'react';
import { isSupabaseConfigured, type AuthSession } from '@/services/supabase.service';
import { useUserStore } from '@/stores/userStore';

interface AuthSessionState {
  session: AuthSession | null;
  loading: boolean;
  error: string | null;
  configured: boolean;
  authChecked: boolean;
  isGuest: boolean;
  guestName: string | null;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
  enterAsGuest: (name: string) => void;
}

/**
 * Client-side auth session hook. Session/guest state lives in `useUserStore`
 * (shared by AuthGuard, Sidebar and ViewLogin); this hook just bootstraps that
 * store once and exposes it with the shape existing callers already expect.
 */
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
