// Ported from apps/web/src/hooks/useAuthSession.ts — same client-side auth
// session hook backed by supabaseService (openspec mobile-native spec:
// "Multiplayer and Cloud Sync Parity"). No 'use client' directive (RN-only,
// no server/client component split).
import { useEffect, useState } from 'react';
import { supabaseService, isSupabaseConfigured, type AuthSession, type SupabaseError } from '../services/supabase.service';

interface AuthSessionState {
  session: AuthSession | null;
  loading: boolean;
  error: string | null;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
}

function messageOf(err: unknown): string {
  return (err as SupabaseError | undefined)?.message ?? 'Something went wrong.';
}

export function useAuthSession(): AuthSessionState {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;

    let unsub: (() => void) | undefined;
    void (async () => {
      try {
        setSession(await supabaseService.auth.getCurrentSession());
      } catch {
        // No session yet — not an error state.
      } finally {
        setLoading(false);
      }
    })();

    unsub = supabaseService.auth.onAuthStateChange(setSession);
    return () => unsub?.();
  }, [configured]);

  const signIn = async (email: string, password: string): Promise<void> => {
    setError(null);
    try {
      setSession(await supabaseService.auth.signIn(email, password));
    } catch (err) {
      setError(messageOf(err));
      throw err;
    }
  };

  const signUp = async (email: string, password: string, username: string): Promise<void> => {
    setError(null);
    try {
      setSession(await supabaseService.auth.signUp(email, password, username));
    } catch (err) {
      setError(messageOf(err));
      throw err;
    }
  };

  const signOut = async (): Promise<void> => {
    setError(null);
    try {
      await supabaseService.auth.signOut();
      setSession(null);
    } catch (err) {
      setError(messageOf(err));
      throw err;
    }
  };

  return { session, loading, error, configured, signIn, signUp, signOut };
}
