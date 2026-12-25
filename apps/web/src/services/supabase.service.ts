// supabase.service.ts — single entry-point for all Supabase access in apps/web.
// No other module in this app may import from @supabase/supabase-js directly.
// Adapted from apps/desktop/src/services/supabase.service.ts: same client/error/
// row-mapping pattern, but reads NEXT_PUBLIC_* env vars via a lazily-created
// client instead of desktop's eager one.

import { createClient, type SupabaseClient, type AuthChangeEvent, type Session } from '@supabase/supabase-js';
import { headToHead, listedTimeLabel, type HeadToHead, ratedFromWire, timeControlFromWire, timeControlKey, timeControlToWire, startSeconds, TIME_PRESETS, parseOAuthCallback } from '@ultimate-tricki/game-core';
import type { Player, ActiveMatchSnapshot, OnlineMoveResult, MatchTerminationResult, DownloadPlatform, TimeControl } from '@ultimate-tricki/types';
import type { RemoteMatch, NewRemoteMatch, RemoteMatchMove, MatchFilter } from '@/types/match.types';
import type { UserProfile, UserStats, OAuthProvider, OAuthOutcome } from '@/types/user.types';
import type { RankingEntry } from '@/types/api.types';
import type { Achievement, AchievementWithStatus, UserAchievement } from '@/types/achievement.types';
import type { Friendship, FriendEntry, FriendOnlineStatus, FriendRequest } from '@/types/friends.types';
import { challengeApi } from './challenge.service';
import { publishPresence, watchPresence, type PresencePublisher } from './friend-presence';

export interface AuthSession {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  isAnonymous: boolean;
  emailConfirmed: boolean;
}

export interface SupabaseError {
  code: string;
  message: string;
  details: string | null;
  hint: string | null;
}

export interface RoomListing {
  id: string;
  code: string;
  hostName: string;
  /** Account of the host; null in rows without one. */
  hostId: string | null;
  hostElo: number;
  /** Time class: 'none' | 'blitz' | 'rapid' | 'custom'. */
  timeControl: string;
  /** Exact time, e.g. "7+4", when the class label doesn't already say it. */
  exactTime: string | null;
  /** Seconds each player starts with; null when the row does not say it. */
  baseSeconds: number | null;
  status: 'waiting' | 'playing' | 'finished';
  createdAt: string;
  isPublic: boolean;
}

// ─── Client initialisation (singleton) ───────────────────────────────────────

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

/** Suffix that makes each friendships Realtime channel topic unique. */
let friendshipChannelSeq = 0;

/** Lazily creates the Supabase client. Throws only when actually used without config. */
function getClient(): SupabaseClient {
  if (client) return client;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Missing Supabase environment variables. Set NEXT_PUBLIC_SUPABASE_URL and ' +
        'NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local (see .env.example).'
    );
  }
  client = createClient(supabaseUrl, supabaseAnonKey);
  return client;
}

/** Whether Supabase is configured in this environment (vs. falling back to local-only). */
export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

// ─── OAuth (PKCE) client ──────────────────────────────────────────────────────
// The main client keeps Supabase's default implicit flow so email confirmation
// and password-reset links keep working when opened in another browser.
// Social sign-in uses this separate PKCE client: only its code verifier is
// persisted (sessionStorage, to survive the provider redirect); the session it
// obtains stays in memory and is handed to the main client with setSession.

const OAUTH_STORAGE_KEY = 'tricki-oauth';
const oauthMemory = new Map<string, string>();
const isVerifierKey = (key: string): boolean => key.endsWith('-code-verifier');
const oauthStorage = {
  getItem: (key: string): string | null =>
    isVerifierKey(key) ? window.sessionStorage.getItem(key) : oauthMemory.get(key) ?? null,
  setItem: (key: string, value: string): void => {
    if (isVerifierKey(key)) window.sessionStorage.setItem(key, value);
    else oauthMemory.set(key, value);
  },
  removeItem: (key: string): void => {
    if (isVerifierKey(key)) window.sessionStorage.removeItem(key);
    else oauthMemory.delete(key);
  },
};

let oauthClient: SupabaseClient | null = null;

function getOAuthClient(): SupabaseClient {
  if (oauthClient) return oauthClient;
  if (!supabaseUrl || !supabaseAnonKey) getClient(); // throws the standard config error
  oauthClient = createClient(supabaseUrl as string, supabaseAnonKey as string, {
    auth: {
      flowType: 'pkce',
      storageKey: OAUTH_STORAGE_KEY,
      storage: oauthStorage,
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return oauthClient;
}

function oauthRedirectUrl(): string {
  return `${window.location.origin}/auth/callback`;
}

// ─── Error normalisation ──────────────────────────────────────────────────────

function toSupabaseError(raw: unknown): SupabaseError {
  if (raw !== null && typeof raw === 'object' && 'message' in raw) {
    const err = raw as Record<string, unknown>;
    return {
      code: typeof err.code === 'string' ? err.code : 'UNKNOWN',
      message: typeof err.message === 'string' ? err.message : 'Unknown error',
      details: typeof err.details === 'string' ? err.details : null,
      hint: typeof err.hint === 'string' ? err.hint : null,
    };
  }
  return { code: 'UNKNOWN', message: String(raw), details: null, hint: null };
}

function throwAs(raw: unknown): never {
  throw toSupabaseError(raw);
}

/**
 * Runs a request that emails an address. Server-side rejections (rate limit,
 * failed delivery) only happen for registered addresses, so reporting them
 * would reveal which ones exist: only an unreachable server rejects.
 */
async function sendEmailNeutrally(request: () => Promise<{ error: Error | null }>): Promise<void> {
  const { error } = await request();
  if (!error) return;
  if (error.name === 'AuthRetryableFetchError') throwAs(error);
  console.warn('[supabase] auth email request rejected:', error.message);
}

// ─── Row-to-domain mappers ────────────────────────────────────────────────────

function rowToRemoteMatch(row: Record<string, unknown>): RemoteMatch {
  return {
    id: row.id as string,
    mode: row.mode as RemoteMatch['mode'],
    playerXId: (row.player_x_id as string | null) ?? null,
    playerOId: (row.player_o_id as string | null) ?? null,
    playerXName: row.player_x_name as string,
    playerOName: row.player_o_name as string,
    result: row.result as RemoteMatch['result'],
    totalMoves: row.total_moves as number,
    durationSeconds: row.duration_seconds as number,
    ratingChangeX: row.rating_change_x as number,
    ratingChangeO: row.rating_change_o as number,
    startedAt: row.started_at as string,
    endedAt: row.ended_at as string,
    createdAt: row.created_at as string,
    isRated: ratedFromWire(row.is_rated),
  };
}

function rowToProfile(row: Record<string, unknown>): UserProfile {
  return {
    id: row.id as string,
    username: row.username as string,
    displayName: row.display_name as string,
    avatarUrl: (row.avatar_url as string | null) ?? null,
    countryCode: (row.country_code as string | null) ?? null,
    bio: (row.bio as string | null) ?? null,
    rating: row.rating as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function rowToStats(row: Record<string, unknown>): UserStats {
  return {
    userId: row.user_id as string,
    totalMatches: row.total_matches as number,
    wins: row.wins as number,
    losses: row.losses as number,
    draws: row.draws as number,
    winStreak: row.win_streak as number,
    bestWinStreak: row.best_win_streak as number,
    totalMoves: row.total_moves as number,
    averageMoveTimeMs: row.average_move_time_ms as number,
    lastMatchAt: (row.last_match_at as string | null) ?? null,
    updatedAt: row.updated_at as string,
  };
}

function defaultStats(userId: string): UserStats {
  return {
    userId,
    totalMatches: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winStreak: 0,
    bestWinStreak: 0,
    totalMoves: 0,
    averageMoveTimeMs: 0,
    lastMatchAt: null,
    updatedAt: new Date(0).toISOString(),
  };
}

// The `user_stats` join comes back as an object for a to-one FK relationship,
// but PostgREST can also return it as an array (or omit it entirely for a
// player with no recorded matches yet) depending on relationship inference.
function rowToStatsOrDefault(userId: string, raw: unknown): UserStats {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (row === null || row === undefined || typeof row !== 'object') {
    return defaultStats(userId);
  }
  return rowToStats(row as Record<string, unknown>);
}

function rowToRemoteMatchMove(row: Record<string, unknown>): RemoteMatchMove {
  return {
    id: row.id as number,
    matchId: row.match_id as string,
    moveNumber: row.move_number as number,
    player: row.player as RemoteMatchMove['player'],
    macroRow: row.macro_row as number,
    macroCol: row.macro_col as number,
    microRow: row.micro_row as number,
    microCol: row.micro_col as number,
    timestampMs: row.timestamp_ms as number,
  };
}

function rpcPlayer(p: string): Player {
  return p.toUpperCase() as Player;
}

function jsonToActiveMatchSnapshot(json: Record<string, unknown>): ActiveMatchSnapshot {
  const moves = (json.moves as Record<string, unknown>[] | null) ?? [];
  return {
    id: json.id as string,
    playerXId: json.playerXId as string,
    playerOId: json.playerOId as string,
    playerXName: json.playerXName as string,
    playerOName: json.playerOName as string,
    currentTurn: rpcPlayer(json.currentTurn as string),
    timeRemainingX: json.timeRemainingX as number,
    timeRemainingO: json.timeRemainingO as number,
    lastTurnStartedAt: json.lastTurnStartedAt as string,
    turnElapsedSeconds: (json.turnElapsedSeconds as number | undefined) ?? 0,
    timeControl: timeControlFromWire({
      // Not stored for unlimited matches nor for those started before the column existed.
      timeControlSeconds: (json.baseSeconds as number | null | undefined)
        ?? Math.max(json.timeRemainingX as number, json.timeRemainingO as number),
      incrementSeconds: (json.incrementSeconds as number | undefined) ?? 0,
      unlimited: (json.isUnlimited as boolean | undefined) ?? false,
    }),
    isRated: ratedFromWire(json.isRated),
    moveCount: json.moveCount as number,
    moves: moves.map((m) => ({
      moveNumber: m.moveNumber as number,
      player: rpcPlayer(m.player as string),
      sb: m.sb as number,
      cell: m.cell as number,
    })),
  };
}

function jsonToOnlineMoveResult(json: Record<string, unknown>): OnlineMoveResult {
  if (json.ok !== true) return { ok: false, moveCount: json.move_count as number };
  const winner = json.winner as string | null;
  return {
    ok: true,
    moveCount: json.move_count as number,
    nextTurn: rpcPlayer(json.next_turn as string),
    timeRemainingX: json.time_remaining_x as number,
    timeRemainingO: json.time_remaining_o as number,
    subWinner: json.sub_winner ? rpcPlayer(json.sub_winner as string) : null,
    gameOver: Boolean(json.game_over),
    winner: winner === null ? null : winner === 'draw' ? 'draw' : rpcPlayer(winner),
  };
}

function jsonToMatchTerminationResult(json: Record<string, unknown>): MatchTerminationResult {
  return {
    ok: json.ok as boolean,
    winner: rpcPlayer(json.winner as string),
    terminationReason: json.termination_reason as MatchTerminationResult['terminationReason'],
    matchId: json.match_id as string,
  };
}

/** Rooms listed by older versions only say their time class. */
function listedBaseSeconds(timeClass: string, stored: number | null): number | null {
  if (stored !== null || (timeClass !== 'blitz' && timeClass !== 'rapid')) return stored;
  return startSeconds(TIME_PRESETS[timeClass]);
}

function rowToRoomListing(row: Record<string, unknown>): RoomListing {
  return {
    id: row.id as string,
    code: row.code as string,
    hostName: row.host_name as string,
    hostId: (row.host_id as string | null) ?? null,
    hostElo: row.host_elo as number,
    timeControl: row.time_control as RoomListing['timeControl'],
    exactTime: listedTimeLabel(
      (row.base_seconds as number | null | undefined) ?? null,
      (row.increment_seconds as number | null | undefined) ?? null,
    ),
    baseSeconds: listedBaseSeconds(row.time_control as string, (row.base_seconds as number | null | undefined) ?? null),
    status: row.status as RoomListing['status'],
    createdAt: row.created_at as string,
    isPublic: (row.is_public as boolean) ?? false,
  };
}

function sessionToAuthSession(session: Session): AuthSession {
  return {
    userId: session.user.id,
    email: session.user.email ?? '',
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at ?? 0,
    isAnonymous: session.user.is_anonymous ?? false,
    emailConfirmed: Boolean(session.user.email_confirmed_at),
  };
}

/** Installs an OAuth-obtained session on the main client (persisted, auto-refreshed). */
async function installSession(accessToken: string, refreshToken: string): Promise<AuthSession> {
  const { data, error } = await getClient().auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (error) throwAs(error);
  if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session after installing OAuth tokens' });
  return sessionToAuthSession(data.session);
}

// ─── Service object ───────────────────────────────────────────────────────────

// Emails always contain '@' and usernames never do, so that alone decides
// whether a lookup is needed. get_email_for_credentials only returns the email
// for a correct password (and is throttled per username), so any miss fails
// with the same message Supabase returns for a wrong password.
async function resolveSignInEmail(identifier: string, password: string): Promise<string> {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) return trimmed;
  const { data, error } = await getClient().rpc('get_email_for_credentials', { p_username: trimmed, p_password: password });
  if (error) throwAs(error);
  if (typeof data !== 'string' || data === '') {
    throwAs({ code: 'invalid_credentials', message: 'Invalid login credentials' });
  }
  return data;
}

/** A pending friendship as the user sees it: with the profile of the other side. */
function rowToFriendRequest(row: Record<string, unknown>, other: 'requester' | 'addressee'): FriendRequest {
  return {
    friendship: {
      id: row.id as string,
      requesterId: row.requester_id as string,
      addresseeId: row.addressee_id as string,
      status: row.status as Friendship['status'],
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    },
    profile: rowToProfile(row[other] as Record<string, unknown>),
    mutualCount: 0, // mutual friends count not implemented in DB yet
  };
}

export const supabaseService = {
  // ── Download events (record_download_event, 20260926000001_admin_console.sql) ──

  downloads: {
    // Fire-and-forget: records one anonymous desktop download click. Never
    // throws and never needs to be awaited, so a download link's navigation is
    // not delayed; every failure (missing config, network, RPC error) is swallowed.
    async record(platform: DownloadPlatform, assetName: string, releaseTag: string): Promise<void> {
      try {
        const { error } = await getClient().rpc('record_download_event', {
          p_platform: platform,
          p_asset_name: assetName,
          p_release_tag: releaseTag,
        });
        if (error) console.warn('[downloads.record] failed:', error.message);
      } catch (err) {
        console.warn('[downloads.record] failed:', err);
      }
    },
  },

  // ── Admin (server-side only) ───────────────────────────────────────────────

  admin: {
    // Asks the server whether the owner of `accessToken` is an admin (is_admin()
    // runs as that user). Used by Route Handlers that serve admin-only data to
    // the desktop app. Uses a throwaway client carrying the caller's JWT so no
    // session is stored or shared between requests. Any failure means false.
    async isAdminWithToken(accessToken: string): Promise<boolean> {
      if (!supabaseUrl || !supabaseAnonKey || !accessToken) return false;
      try {
        const scoped = createClient(supabaseUrl, supabaseAnonKey, {
          global: { headers: { Authorization: `Bearer ${accessToken}` } },
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const { data, error } = await scoped.rpc('is_admin');
        return !error && data === true;
      } catch {
        return false;
      }
    },
  },

  // ── Broker access (server-side only) ───────────────────────────────────────
  // Both run as the caller (their JWT), so RLS decides what they may see.

  broker: {
    /** The user id owning `accessToken` (guests included), or null when the token is not valid. */
    async userIdWithToken(accessToken: string): Promise<string | null> {
      if (!supabaseUrl || !supabaseAnonKey || !accessToken) return null;
      try {
        const scoped = createClient(supabaseUrl, supabaseAnonKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const { data, error } = await scoped.auth.getUser(accessToken);
        return error || !data.user ? null : data.user.id;
      } catch {
        return null;
      }
    },

    /** Whether the owner of `accessToken` plays in the live match (active_matches is readable by participants only). Throws when the lookup itself fails. */
    async isMatchParticipantWithToken(accessToken: string, matchId: string): Promise<boolean> {
      if (!supabaseUrl || !supabaseAnonKey) throw new Error('Supabase is not configured');
      const scoped = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data, error } = await scoped.from('active_matches').select('id').eq('id', matchId).maybeSingle();
      if (error) throw new Error(error.message);
      return data !== null;
    },
  },

  auth: {
    // Returns `null` (not an error) when Supabase's project requires email
    // confirmation — `data.session` is legitimately absent until the user
    // clicks the confirmation link, so the caller shows a "check your email"
    // state instead of a hard failure.
    async signUp(email: string, password: string, username: string): Promise<AuthSession | null> {
      try {
        const { data, error } = await getClient().auth.signUp({
          email,
          password,
          options: { data: { username }, emailRedirectTo: `${window.location.origin}/confirmed` },
        });
        if (error) throwAs(error);
        if (!data.session) return null;
        return sessionToAuthSession(data.session);
      } catch (err) {
        throwAs(err);
      }
    },

    // `identifier` is an email or a username; a username is resolved to its
    // account email via the get_email_for_credentials RPC first.
    async signIn(identifier: string, password: string, rememberMe: boolean = true): Promise<AuthSession> {
      try {
        if (rememberMe) {
          localStorage.removeItem('tricki_no_remember');
        } else {
          localStorage.setItem('tricki_no_remember', '1');
        }
        const email = await resolveSignInEmail(identifier, password);
        const { data, error } = await getClient().auth.signInWithPassword({ email, password });
        if (error) throwAs(error);
        if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session returned after sign-in' });
        return sessionToAuthSession(data.session);
      } catch (err) {
        throwAs(err);
      }
    },

    async signInAnonymously(): Promise<AuthSession> {
      try {
        const { data, error } = await getClient().auth.signInAnonymously();
        if (error) throwAs(error);
        if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session returned after anonymous sign-in' });
        return sessionToAuthSession(data.session);
      } catch (err) {
        throwAs(err);
      }
    },

    // Deletes the account and its data on the server for good, then the stored session.
    async deleteAccount(): Promise<void> {
      try {
        const { error } = await getClient().rpc('delete_my_account');
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
      // The user is already gone: a failure here must not look like a failed deletion.
      await getClient().auth.signOut({ scope: 'local' }).catch(() => undefined);
    },

    async signOut(): Promise<void> {
      try {
        // A guest account is throwaway: delete it while its session can still ask.
        // Best effort — the server also purges expired guests on a schedule.
        const { data } = await getClient().auth.getSession();
        if (data.session?.user.is_anonymous) await getClient().rpc('delete_guest_account');
        const { error } = await getClient().auth.signOut();
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async getCurrentSession(): Promise<AuthSession | null> {
      try {
        const { data, error } = await getClient().auth.getSession();
        if (error) throwAs(error);
        return data.session ? sessionToAuthSession(data.session) : null;
      } catch (err) {
        throwAs(err);
      }
    },

    onAuthStateChange(callback: (session: AuthSession | null) => void): () => void {
      const {
        data: { subscription },
      } = getClient().auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
        callback(session ? sessionToAuthSession(session) : null);
      });
      return () => subscription.unsubscribe();
    },

    async resetPasswordForEmail(email: string): Promise<void> {
      await sendEmailNeutrally(() => getClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      }));
    },

    async resendConfirmation(email: string): Promise<void> {
      await sendEmailNeutrally(() => getClient().auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/confirmed` },
      }));
    },

    // Starts Google/GitHub sign-in on the PKCE client; the browser navigates to
    // the provider and comes back to /auth/callback (see completeOAuthCallback).
    async signInWithOAuth(provider: OAuthProvider): Promise<OAuthOutcome> {
      try {
        localStorage.removeItem('tricki_no_remember');
        const { error } = await getOAuthClient().auth.signInWithOAuth({
          provider,
          options: { redirectTo: oauthRedirectUrl() },
        });
        if (error) throwAs(error);
        return 'redirected';
      } catch (err) {
        throwAs(err);
      }
    },

    // Exchanges a PKCE authorization code for a session and installs it on the
    // main client. Rejects invalid, expired or replayed codes.
    async exchangeCodeForSession(code: string): Promise<AuthSession> {
      try {
        const { data, error } = await getOAuthClient().auth.exchangeCodeForSession(code);
        if (error) throwAs(error);
        if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session returned after code exchange' });
        return await installSession(data.session.access_token, data.session.refresh_token);
      } catch (err) {
        throwAs(err);
      }
    },

    // Handles the full /auth/callback URL: provider error, PKCE code (sign-in)
    // or implicit tokens (linkIdentity on the main client).
    async completeOAuthCallback(url: string): Promise<AuthSession> {
      const parsed = parseOAuthCallback(url);
      if (parsed.kind === 'error') throwAs({ code: parsed.code, message: parsed.message });
      if (parsed.kind === 'invalid') throwAs({ code: 'invalid_callback', message: 'Invalid OAuth callback' });
      if (parsed.kind === 'code') return supabaseService.auth.exchangeCodeForSession(parsed.code);
      try {
        return await installSession(parsed.accessToken, parsed.refreshToken);
      } catch (err) {
        throwAs(err);
      }
    },

    // Links a provider identity to the current (anonymous) user, keeping its
    // auth.uid(). Requires enable_manual_linking. Navigates to the provider.
    async linkIdentity(provider: OAuthProvider): Promise<OAuthOutcome> {
      try {
        const { error } = await getClient().auth.linkIdentity({
          provider,
          options: { redirectTo: oauthRedirectUrl() },
        });
        if (error) throwAs(error);
        return 'redirected';
      } catch (err) {
        throwAs(err);
      }
    },

    async getLinkedProviders(): Promise<OAuthProvider[]> {
      try {
        const { data, error } = await getClient().auth.getUserIdentities();
        if (error) throwAs(error);
        return (['google', 'github'] as const).filter((p) => data.identities.some((i) => i.provider === p));
      } catch (err) {
        throwAs(err);
      }
    },

    async updatePassword(newPassword: string): Promise<void> {
      try {
        const { error } = await getClient().auth.updateUser({ password: newPassword });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },
  },

  matches: {
    async saveMatch(matchData: NewRemoteMatch): Promise<RemoteMatch> {
      try {
        const dbRow = {
          id: matchData.id,
          mode: matchData.mode,
          player_x_id: matchData.playerXId,
          player_o_id: matchData.playerOId,
          player_x_name: matchData.playerXName,
          player_o_name: matchData.playerOName,
          result: matchData.result,
          total_moves: matchData.totalMoves,
          duration_seconds: matchData.durationSeconds,
          started_at: matchData.startedAt,
          ended_at: matchData.endedAt,
        };
        const { data, error } = await getClient().from('matches').insert(dbRow).select().single();
        if (error) throwAs(error);
        return rowToRemoteMatch(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async saveMatchMoves(
      matchId: string,
      moves: Array<{
        moveNumber: number;
        player: 'x' | 'o';
        macroRow: number;
        macroCol: number;
        microRow: number;
        microCol: number;
        timestampMs: number;
      }>,
    ): Promise<void> {
      if (moves.length === 0) return;
      try {
        const rows = moves.map((m) => ({
          match_id: matchId,
          move_number: m.moveNumber,
          player: m.player,
          macro_row: m.macroRow,
          macro_col: m.macroCol,
          micro_row: m.microRow,
          micro_col: m.microCol,
          timestamp_ms: m.timestampMs,
        }));
        const { error } = await getClient().from('match_moves').insert(rows);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async getUserMatches(userId: string, filters?: MatchFilter): Promise<RemoteMatch[]> {
      try {
        let query = getClient()
          .from('matches')
          .select('*')
          .or(`player_x_id.eq.${userId},player_o_id.eq.${userId}`)
          .order('created_at', { ascending: false });

        if (filters?.mode) query = query.eq('mode', filters.mode);
        if (filters?.result) query = query.eq('result', filters.result);
        if (filters?.fromDate) query = query.gte('created_at', filters.fromDate);
        if (filters?.toDate) query = query.lte('created_at', filters.toDate);
        if (filters?.limit) query = query.limit(filters.limit);
        if (filters?.offset !== undefined && filters?.limit !== undefined) {
          query = query.range(filters.offset, filters.offset + filters.limit - 1);
        }

        const { data, error } = await query;
        if (error) throwAs(error);
        return (data as Record<string, unknown>[]).map(rowToRemoteMatch);
      } catch (err) {
        throwAs(err);
      }
    },

    /** The stored row of a finished match, or null while the server has not archived it yet. */
    async findMatch(matchId: string): Promise<RemoteMatch | null> {
      try {
        const { data, error } = await getClient().from('matches').select('*').eq('id', matchId).maybeSingle();
        if (error) throwAs(error);
        return data ? rowToRemoteMatch(data as Record<string, unknown>) : null;
      } catch (err) {
        throwAs(err);
      }
    },

    async getMatch(matchId: string): Promise<RemoteMatch> {
      try {
        const { data, error } = await getClient().from('matches').select('*').eq('id', matchId).single();
        if (error) throwAs(error);
        return rowToRemoteMatch(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async getMatchMoves(matchId: string): Promise<RemoteMatchMove[]> {
      try {
        const { data, error } = await getClient()
          .from('match_moves')
          .select('*')
          .eq('match_id', matchId)
          .order('move_number', { ascending: true });
        if (error) throwAs(error);
        return (data as Record<string, unknown>[]).map(rowToRemoteMatchMove);
      } catch (err) {
        throwAs(err);
      }
    },

    // ── Server-authoritative online match RPCs ──────────────────────────────
    // Every call here is a single atomic Postgres transaction — see
    // supabase/migrations/20260918000003_active_match_rpcs.sql. Errors carry
    // one of the OnlineRpcErrorCode strings as `SupabaseError.message`.

    async startOnlineMatch(params: {
      matchId: string;
      opponentId: string;
      mySide: 'X' | 'O';
      myName: string;
      opponentName: string;
      timeControl: TimeControl;
      /** Stored with the match; absent means rated. */
      isRated?: boolean;
    }): Promise<void> {
      try {
        const { timeControlSeconds, incrementSeconds, unlimited } = timeControlToWire(params.timeControl);
        const { error } = await getClient().rpc('start_online_match', {
          p_match_id: params.matchId,
          p_opponent_id: params.opponentId,
          p_my_side: params.mySide.toLowerCase(),
          p_my_name: params.myName,
          p_opponent_name: params.opponentName,
          p_time_control_seconds: timeControlSeconds,
          p_increment_seconds: incrementSeconds,
          p_unlimited: unlimited,
          p_is_rated: params.isRated ?? true,
        });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async getActiveMatch(): Promise<ActiveMatchSnapshot | null> {
      try {
        const { data, error } = await getClient().rpc('get_active_match');
        if (error) throwAs(error);
        if (!data) return null;
        return jsonToActiveMatchSnapshot(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async submitOnlineMove(matchId: string, moveNumber: number, sb: number, cell: number): Promise<OnlineMoveResult> {
      try {
        const { data, error } = await getClient().rpc('submit_online_move', {
          p_match_id: matchId,
          p_move_number: moveNumber,
          p_sb: sb,
          p_cell: cell,
        });
        if (error) throwAs(error);
        return jsonToOnlineMoveResult(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async resignOnlineMatch(matchId: string): Promise<MatchTerminationResult> {
      try {
        const { data, error } = await getClient().rpc('resign_online_match', { p_match_id: matchId });
        if (error) throwAs(error);
        return jsonToMatchTerminationResult(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async claimOnlineTimeout(matchId: string): Promise<MatchTerminationResult> {
      try {
        const { data, error } = await getClient().rpc('claim_online_timeout', { p_match_id: matchId });
        if (error) throwAs(error);
        return jsonToMatchTerminationResult(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async claimOnlineAbandonment(matchId: string): Promise<MatchTerminationResult> {
      try {
        const { data, error } = await getClient().rpc('claim_online_abandonment', { p_match_id: matchId });
        if (error) throwAs(error);
        return jsonToMatchTerminationResult(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    /** Tells the server that this player is at the match. See `guardMatchPresence`. */
    async touchOnlineMatch(matchId: string): Promise<void> {
      try {
        const { error } = await getClient().rpc('touch_online_match', { p_match_id: matchId });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    // Opens a Supabase Realtime Presence channel scoped to one match so
    // useOnlineGame can detect an opponent disconnect without polling. Presence
    // state diffing (not raw join/leave events) decides "opponent went from
    // present to absent" vs. "opponent (re)appeared" — sync fires on every
    // change to the shared presence state (including our own .track() call),
    // so we compare against the previously-known opponent presence rather than
    // reacting to leave/join events blindly.
    watchPresence(
      matchId: string,
      myUserId: string,
      onOpponentLeave: () => void,
      onOpponentReturn: () => void
    ): () => void {
      const channel = getClient().channel(`presence:match:${matchId}`, {
        config: { presence: { key: myUserId } },
      });

      let opponentPresent = false;

      channel
        .on('presence', { event: 'sync' }, () => {
          const state = channel.presenceState();
          const opponentNowPresent = Object.keys(state).some((key) => key !== myUserId);
          if (opponentNowPresent && !opponentPresent) {
            opponentPresent = true;
            onOpponentReturn();
          } else if (!opponentNowPresent && opponentPresent) {
            opponentPresent = false;
            onOpponentLeave();
          }
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            void channel.track({ online: true });
          }
        });

      return () => {
        void channel.untrack();
        void getClient().removeChannel(channel);
      };
    },
  },

  profile: {
    async getProfile(userId: string): Promise<UserProfile> {
      try {
        const { data, error } = await getClient().from('profiles').select('*').eq('id', userId).single();
        if (error) throwAs(error);
        return rowToProfile(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    /** Saved avatars by account id. Ids without a profile come back as null. */
    async getAvatars(userIds: string[]): Promise<Record<string, string | null>> {
      try {
        const { data, error } = await getClient().from('profiles').select('id, avatar_url').in('id', userIds);
        if (error) throwAs(error);
        const saved = new Map((data ?? []).map((row) => [row.id as string, (row.avatar_url as string | null) ?? null]));
        return Object.fromEntries(userIds.map((id) => [id, saved.get(id) ?? null]));
      } catch (err) {
        throwAs(err);
      }
    },

    async updateProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile> {
      try {
        const dbUpdates: Record<string, unknown> = {};
        if (updates.username !== undefined) dbUpdates.username = updates.username;
        // display_name always mirrors username (also enforced by a DB trigger).
        const displayName = updates.username ?? updates.displayName;
        if (displayName !== undefined) dbUpdates.display_name = displayName;
        if (updates.avatarUrl !== undefined) dbUpdates.avatar_url = updates.avatarUrl;
        if (updates.countryCode !== undefined) dbUpdates.country_code = updates.countryCode;
        if (updates.bio !== undefined) dbUpdates.bio = updates.bio;

        const { data, error } = await getClient().from('profiles').update(dbUpdates).eq('id', userId).select().single();
        if (error) throwAs(error);
        return rowToProfile(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async searchProfiles(query: string, limit = 10): Promise<UserProfile[]> {
      try {
        const { data, error } = await getClient()
          .from('profiles')
          .select('*')
          .or(`username.ilike.%${query}%,display_name.ilike.%${query}%`)
          .limit(limit);
        if (error) throwAs(error);
        return (data as Record<string, unknown>[]).map(rowToProfile);
      } catch (err) {
        throwAs(err);
      }
    },

    async checkUsernameAvailable(username: string): Promise<boolean> {
      const { data } = await getClient().from('profiles').select('id').eq('username', username).maybeSingle();
      return data === null;
    },
  },

  stats: {
    async getUserStats(userId: string): Promise<UserStats> {
      try {
        const { data, error } = await getClient().from('user_stats').select('*').eq('user_id', userId).single();
        if (error) throwAs(error);
        return rowToStats(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async getGlobalRanking(limit = 50, offset = 0): Promise<RankingEntry[]> {
      try {
        const { data, error } = await getClient()
          .from('profiles')
          .select('*, user_stats(*)')
          .eq('is_guest', false)
          .order('rating', { ascending: false })
          .range(offset, offset + limit - 1);
        if (error) throwAs(error);

        return (data as Record<string, unknown>[]).map((row, index) => {
          const profile = rowToProfile(row);
          return {
            profile,
            stats: rowToStatsOrDefault(profile.id, row.user_stats),
            rank: offset + index + 1,
          };
        });
      } catch (err) {
        throwAs(err);
      }
    },

    /** Online matches between two accounts, from the side of the first. */
    async getHeadToHead(userId: string, friendId: string): Promise<HeadToHead> {
      try {
        const { data, error } = await getClient()
          .from('matches')
          .select('player_x_id, result')
          .eq('mode', 'online')
          .or(`and(player_x_id.eq.${userId},player_o_id.eq.${friendId}),and(player_x_id.eq.${friendId},player_o_id.eq.${userId})`);
        if (error) throwAs(error);
        return headToHead((data as Array<{ player_x_id: string | null; result: string }>).map((m) => ({ playerXId: m.player_x_id, result: m.result })), userId);
      } catch (err) {
        throwAs(err);
      }
    },

    /** One account's row of the ranking, with its real position however far down it is. */
    async getRankingEntry(userId: string): Promise<RankingEntry> {
      try {
        const { data, error } = await getClient().from('profiles').select('*, user_stats(*)').eq('id', userId).single();
        if (error) throwAs(error);
        const row = data as Record<string, unknown>;
        const profile = rowToProfile(row);
        // Same order as the list: rating, then id.
        const above = await getClient()
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('is_guest', false)
          .or(`rating.gt.${profile.rating},and(rating.eq.${profile.rating},id.lt.${profile.id})`);
        if (above.error) throwAs(above.error);
        return { profile, stats: rowToStatsOrDefault(profile.id, row.user_stats), rank: (above.count ?? 0) + 1 };
      } catch (err) {
        throwAs(err);
      }
    },
  },

  achievements: {
    async getAll(userId: string): Promise<AchievementWithStatus[]> {
      try {
        const [catalogRes, unlockedRes] = await Promise.all([
          getClient().from('achievements').select('*').order('category'),
          getClient().from('user_achievements').select('*').eq('user_id', userId),
        ]);
        if (catalogRes.error) throwAs(catalogRes.error);
        if (unlockedRes.error) throwAs(unlockedRes.error);

        const unlockedMap = new Map<string, string>(
          (unlockedRes.data as Record<string, unknown>[]).map((row) => [
            row.achievement_id as string,
            row.unlocked_at as string,
          ])
        );

        return (catalogRes.data as Record<string, unknown>[]).map((row): AchievementWithStatus => {
          const id = row.id as string;
          const unlockedAt = unlockedMap.get(id) ?? null;
          return {
            id,
            emoji: row.emoji as string,
            name: row.name as string,
            description: row.description as string,
            category: row.category as Achievement['category'],
            isHidden: row.is_hidden as boolean,
            unlocked: unlockedAt !== null,
            unlockedAt,
          };
        });
      } catch (err) {
        throwAs(err);
      }
    },

    async getUserUnlocked(userId: string): Promise<UserAchievement[]> {
      try {
        const { data, error } = await getClient().from('user_achievements').select('*').eq('user_id', userId);
        if (error) throwAs(error);
        return (data as Record<string, unknown>[]).map((row): UserAchievement => ({
          userId: row.user_id as string,
          achievementId: row.achievement_id as string,
          unlockedAt: row.unlocked_at as string,
        }));
      } catch (err) {
        throwAs(err);
      }
    },

    /** The hour and the country some achievements need. Only the server reads it. */
    async setMyTimezone(timezone: string): Promise<void> {
      try {
        const { error } = await getClient().rpc('set_my_timezone', { p_timezone: timezone });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },
  },

  /** Challenges between friends. */
  challenges: challengeApi(getClient),

  friends: {
    async getFriends(userId: string): Promise<FriendEntry[]> {
      try {
        const { data, error } = await getClient()
          .from('friendships')
          .select('*, requester:profiles!friendships_requester_id_fkey(*), addressee:profiles!friendships_addressee_id_fkey(*)')
          .eq('status', 'accepted')
          .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
        if (error) throwAs(error);

        return (data as Record<string, unknown>[]).map((row): FriendEntry => {
          const friendship: Friendship = {
            id: row.id as string,
            requesterId: row.requester_id as string,
            addresseeId: row.addressee_id as string,
            status: row.status as Friendship['status'],
            createdAt: row.created_at as string,
            updatedAt: row.updated_at as string,
          };
          const friendRow = (row.requester_id as string) === userId
            ? row.addressee as Record<string, unknown>
            : row.requester as Record<string, unknown>;
          const profile = rowToProfile(friendRow);
          return {
            friendship,
            profile,
          };
        });
      } catch (err) {
        throwAs(err);
      }
    },

    /** Requests other players sent to the user. */
    async getRequests(userId: string): Promise<FriendRequest[]> {
      try {
        const { data, error } = await getClient()
          .from('friendships')
          .select('*, requester:profiles!friendships_requester_id_fkey(*)')
          .eq('addressee_id', userId)
          .eq('status', 'pending');
        if (error) throwAs(error);
        return (data as Record<string, unknown>[]).map((row) => rowToFriendRequest(row, 'requester'));
      } catch (err) {
        throwAs(err);
      }
    },

    /** Requests the user sent and nobody has answered yet. */
    async getSentRequests(userId: string): Promise<FriendRequest[]> {
      try {
        const { data, error } = await getClient()
          .from('friendships')
          .select('*, addressee:profiles!friendships_addressee_id_fkey(*)')
          .eq('requester_id', userId)
          .eq('status', 'pending');
        if (error) throwAs(error);
        return (data as Record<string, unknown>[]).map((row) => rowToFriendRequest(row, 'addressee'));
      } catch (err) {
        throwAs(err);
      }
    },

    async sendRequest(requesterId: string, addresseeUsername: string): Promise<void> {
      try {
        // Case-insensitive, trimmed lookup. LIKE metacharacters are escaped so
        // an underscore in a username matches only itself.
        const username = addresseeUsername.trim();
        const pattern = username.replace(/[\\%_]/g, (c) => `\\${c}`);
        const { data: profileRows, error: profileError } = await getClient()
          .from('profiles')
          .select('id, username')
          .ilike('username', pattern)
          .limit(5);
        if (profileError) throwAs(profileError);
        const rows = (profileRows ?? []) as Array<{ id: string; username: string }>;
        // Usernames are unique only case-sensitively, so prefer the exact match.
        const addressee = rows.find((r) => r.username === username) ?? (rows.length === 1 ? rows[0] : undefined);
        if (!addressee) throwAs({ code: 'USER_NOT_FOUND', message: `No player named "${username}"` });
        const addresseeId = addressee.id;

        const { error } = await getClient().from('friendships').insert({ requester_id: requesterId, addressee_id: addresseeId });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    // Calls onChange with the friendship id on any change touching userId.
    // INSERT/UPDATE are filtered per side (RLS already limits them to the
    // user's own rows). DELETE payloads carry only the primary key under RLS,
    // so they can't be filtered by user — the caller decides by id whether a
    // deletion concerns it. Returns an unsubscribe function.
    subscribeToChanges(
      userId: string,
      onChange: (friendshipId: string, event: 'INSERT' | 'UPDATE' | 'DELETE') => void,
    ): () => void {
      const handle = (payload: { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; new: unknown; old: unknown }): void => {
        const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Record<string, unknown>;
        if (typeof row.id === 'string') onChange(row.id, payload.eventType);
      };
      // client.channel() returns an existing channel with the same topic, and
      // adding listeners to one that already joined throws. A unique topic per
      // call keeps every subscription on a fresh channel, even while a previous
      // one is still tearing down asynchronously.
      friendshipChannelSeq += 1;
      const channel = getClient()
        .channel(`friendships:${userId}:${friendshipChannelSeq}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friendships', filter: `requester_id=eq.${userId}` }, handle)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friendships', filter: `addressee_id=eq.${userId}` }, handle)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'friendships', filter: `requester_id=eq.${userId}` }, handle)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'friendships', filter: `addressee_id=eq.${userId}` }, handle)
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'friendships' }, handle)
        .subscribe();
      return () => {
        void getClient().removeChannel(channel);
      };
    },

    /** Shares this session's status with the user's friends. */
    publishPresence: (userId: string): PresencePublisher => publishPresence(getClient(), userId),

    /** Follows a friend's status; returns a function that stops it. */
    watchPresence: (friendId: string, onStatus: (status: FriendOnlineStatus | null) => void): (() => void) =>
      watchPresence(getClient(), friendId, onStatus),

    async sendRequestById(requesterId: string, addresseeId: string): Promise<void> {
      try {
        const { error } = await getClient().from('friendships').insert({ requester_id: requesterId, addressee_id: addresseeId });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async acceptRequest(friendshipId: string): Promise<void> {
      try {
        const { error } = await getClient().from('friendships').update({ status: 'accepted' }).eq('id', friendshipId);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async rejectRequest(friendshipId: string): Promise<void> {
      try {
        const { error } = await getClient().from('friendships').delete().eq('id', friendshipId);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    /** Withdraws a sent request. One accepted in the meantime is a friendship and stays. */
    async cancelRequest(friendshipId: string): Promise<void> {
      try {
        const { error } = await getClient().from('friendships').delete().eq('id', friendshipId).eq('status', 'pending');
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async removeFriend(friendshipId: string): Promise<void> {
      try {
        const { error } = await getClient().from('friendships').delete().eq('id', friendshipId);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async getSuggested(userId: string, limit = 5): Promise<UserProfile[]> {
      try {
        const { data: existing } = await getClient()
          .from('friendships')
          .select('requester_id, addressee_id')
          .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

        const excludedIds = new Set<string>([userId]);
        if (existing) {
          for (const row of existing as Record<string, unknown>[]) {
            excludedIds.add(row.requester_id as string);
            excludedIds.add(row.addressee_id as string);
          }
        }

        const { data, error } = await getClient()
          .from('profiles')
          .select('*')
          .order('rating', { ascending: false })
          .limit(limit + excludedIds.size);
        if (error) throwAs(error);

        return (data as Record<string, unknown>[])
          .filter((row) => !excludedIds.has(row.id as string))
          .slice(0, limit)
          .map(rowToProfile);
      } catch (err) {
        throwAs(err);
      }
    },
  },

  rooms: {
    async create(data: { code: string; hostName: string; hostElo: number; timeControl: TimeControl; isPublic?: boolean; hostId?: string | null }): Promise<RoomListing> {
      try {
        const { data: row, error } = await getClient()
          .from('rooms')
          .insert({
            code: data.code,
            host_name: data.hostName,
            host_elo: data.hostElo,
            time_control: timeControlKey(data.timeControl),
            base_seconds: data.timeControl.unlimited ? null : data.timeControl.baseSeconds,
            increment_seconds: data.timeControl.unlimited ? null : data.timeControl.incrementSeconds,
            status: 'waiting',
            is_public: data.isPublic ?? false,
            host_id: data.hostId ?? null,
          })
          .select()
          .single();
        if (error) throwAs(error);
        return rowToRoomListing(row as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async updateStatus(code: string, status: 'playing' | 'finished'): Promise<void> {
      try {
        const { error } = await getClient().from('rooms').update({ status }).eq('code', code);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async delete(code: string): Promise<void> {
      try {
        const { error } = await getClient().from('rooms').delete().eq('code', code);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    // Deletes every waiting room this host previously created — called right
    // before create() so a host can never have more than one waiting room
    // listed at once (see openspec change authoritative-atomic-game-sessions).
    async deleteAllWaitingForHost(hostId: string): Promise<void> {
      try {
        const { error } = await getClient().from('rooms').delete().eq('host_id', hostId).eq('status', 'waiting');
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async listWaiting(): Promise<RoomListing[]> {
      try {
        const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
        const { data, error } = await getClient()
          .from('rooms')
          .select('*')
          .eq('status', 'waiting')
          .gte('created_at', cutoff)
          .order('created_at', { ascending: false });
        if (error) throwAs(error);
        return (data as Record<string, unknown>[]).map(rowToRoomListing);
      } catch (err) {
        throwAs(err);
      }
    },

    // onDelete receives the room id: with RLS enabled, Realtime DELETE (and
    // UPDATE old) payloads carry only the primary key, whatever the replica
    // identity.
    subscribeToWaiting(
      onInsert: (r: RoomListing) => void,
      onDelete: (id: string) => void,
      onUpdate: (r: RoomListing) => void,
    ): () => void {
      const channel = getClient()
        .channel('rooms-waiting')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'rooms' },
          (payload) => {
            const row = payload.new as Record<string, unknown>;
            if (row.status === 'waiting') {
              onInsert(rowToRoomListing(row));
            }
          },
        )
        .on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'rooms' },
          (payload) => {
            const row = payload.old as Record<string, unknown>;
            if (typeof row.id === 'string') {
              onDelete(row.id);
            }
          },
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'rooms' },
          (payload) => {
            const row = payload.new as Record<string, unknown>;
            if (row.status !== 'waiting') {
              if (typeof row.id === 'string') {
                onDelete(row.id);
              }
            } else {
              onUpdate(rowToRoomListing(row));
            }
          },
        )
        .subscribe();

      return () => {
        void getClient().removeChannel(channel);
      };
    },
  },
};
