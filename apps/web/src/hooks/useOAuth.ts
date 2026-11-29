'use client';

import type { OAuthErrorCode, OAuthProvider } from '@/types/user.types';
import { useUserStore } from '@/stores/userStore';

interface OAuthState {
  pending: OAuthProvider | null;
  error: OAuthErrorCode | null;
  signIn: (provider: OAuthProvider) => Promise<void>;
  link: (provider: OAuthProvider) => Promise<void>;
  complete: (url: string) => Promise<boolean>;
  clearError: () => void;
}

/** OAuth social login (Google/GitHub) state and actions from `useUserStore`. */
export function useOAuth(): OAuthState {
  const pending = useUserStore((s) => s.oauthPending);
  const error = useUserStore((s) => s.oauthError);
  const signIn = useUserStore((s) => s.signInWithOAuth);
  const link = useUserStore((s) => s.linkIdentity);
  const complete = useUserStore((s) => s.completeOAuth);
  const clearError = useUserStore((s) => s.clearOAuthError);
  return { pending, error, signIn, link, complete, clearError };
}
