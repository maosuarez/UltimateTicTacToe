// user.types.ts — types for auth, profiles, stats, and local preferences

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  countryCode: string | null;
  bio: string | null;
  rating: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserStats {
  userId: string;
  totalMatches: number;
  wins: number;
  losses: number;
  draws: number;
  winStreak: number;
  bestWinStreak: number;
  totalMoves: number;
  averageMoveTimeMs: number;
  lastMatchAt: string | null;
  updatedAt: string;
}

// Stored locally via tauri-plugin-store, never sent to Supabase
export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  soundEnabled: boolean;
  animationsEnabled: boolean;
  language: string;
}

export interface AuthSession {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // Unix timestamp in seconds
  isAnonymous: boolean;
}

// ─── OAuth social login (add-oauth-social-login) ─────────────────────────────

/** Third-party identity providers enabled in Supabase Auth. */
export type OAuthProvider = 'google' | 'github';

/**
 * Outcome of an OAuth sign-in or identity-link attempt that did not throw.
 * - `redirected`: the page navigated to the provider (web); the session arrives on /auth/callback.
 * - `signed_in`: the callback was received and exchanged; a session now exists.
 * - `cancelled`: the user closed the browser or denied access; no session was created.
 * Failures (provider error, invalid/replayed code, identity already linked) throw a SupabaseError.
 */
export type OAuthOutcome = 'redirected' | 'signed_in' | 'cancelled';

/** User-facing OAuth failure categories; clients map them to i18n strings. */
export type OAuthErrorCode = 'cancelled' | 'already_linked' | 'invalid_callback' | 'failed';
