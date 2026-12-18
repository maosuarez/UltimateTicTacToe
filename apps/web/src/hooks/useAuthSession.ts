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
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  enterAsGuest: () => Promise<void>;
  resetPasswordForEmail: (email: string) => Promise<void>;
  resendConfirmation: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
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
    error,
    init,
    signIn,
    signUp,
    signOut,
    enterAsGuest,
    resetPasswordForEmail,
    resendConfirmation,
    updatePassword,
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
    signIn,
    signUp,
    signOut,
    enterAsGuest,
    resetPasswordForEmail,
    resendConfirmation,
    updatePassword,
  };
}
