// supabase.service.ts
// Single entry-point for all Supabase access. No other file may import from
// @supabase/supabase-js directly.

import { createClient, type SupabaseClient, type AuthChangeEvent, type Session } from '@supabase/supabase-js';
import type { AdminCount, AdminListUsersQuery, AdminUsageMetrics, AdminUserPage, AdminUserRow, DownloadMetrics } from '@ultimate-tricki/types';
import { headToHead, type HeadToHead, listedTimeLabel, ratedFromWire, timeControlFromWire, timeControlKey, timeControlToWire, startSeconds, TIME_PRESETS, parseOAuthCallback } from '@ultimate-tricki/game-core';
import { ADMIN_USERS_PAGE_SIZE } from '@ultimate-tricki/types';
import type { Player, ActiveMatchSnapshot, OnlineMoveResult, MatchTerminationResult, TimeControl, RegisterModelResult, TournamentResultsUpload, SubmitTournamentResultsResult, VerifiedTournamentStanding } from '@ultimate-tricki/types';
import { TOURNAMENT_BUS_EVENTS } from '@ultimate-tricki/types';
import type {
  CommunityModel,
  GameVerificationStatus,
  SubmitGameVerificationInput,
  CommunityModelDetail,
  CreateOnlineTournamentInput,
  CreateOnlineTournamentResult,
  OnlineTournament,
  OnlineTournamentMatch,
  OnlineTournamentParticipant,
  OnlineTournamentStatus,
  ReportTournamentMatchInput,
  ReportTournamentMatchResult,
} from '@ultimate-tricki/types';
import type { AuthSession, UserProfile, UserStats, OAuthProvider, OAuthOutcome } from '@/types/user.types';
import type { RemoteMatch, RemoteMatchMove, MatchFilter } from '@/types/match.types';
import type { RankingEntry, RoomListing, SupabaseError } from '@/types/api.types';
import type { Achievement, AchievementWithStatus, UserAchievement } from '@/types/achievement.types';
import type { Friendship, FriendEntry, FriendOnlineStatus, FriendRequest } from '@/types/friends.types';
import {
  parseAll,
  parseCommunityModel,
  parseVerificationStatus,
  parseMatch,
  parseOnlineTournament,
  parseParticipant,
  parseReportResult,
} from '@/services/onlineTournamentMappers';
import { openAndAwaitOAuthCallback, OAUTH_REDIRECT_URL } from '@/services/native/deepLink.service';
import { challengeApi } from './challenge.service';
import { publishPresence, watchPresence, type PresencePublisher } from './friend-presence';

// ─── Client initialisation (singleton) ───────────────────────────────────────

const isTestEnv = import.meta.env.MODE === 'test' || process.env.NODE_ENV === 'test';
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string) || (isTestEnv ? 'http://localhost:54321' : '');
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || (isTestEnv ? 'test-anon-key' : '');
// Desktop has no HTTP server of its own to receive email links, so auth emails
// (sign-up confirmation, password reset) point at the web app instead, opened
// in the system's default browser.
const webAppUrl = (import.meta.env.VITE_WEB_APP_URL as string | undefined) ?? 'http://localhost:3000';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. ' +
    'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local'
  );
}

// Every HTTP request (REST, RPC, auth refresh) gets a hard deadline: a dropped
// connection otherwise leaves the promise pending forever and the UI stuck in
// its loading state. Realtime uses WebSockets and is unaffected.
const REQUEST_TIMEOUT_MS = 20_000;

// Built by hand (not AbortSignal.timeout/any) so older WebKitGTK webviews work too.
const fetchWithTimeout: typeof fetch = (input, init) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), REQUEST_TIMEOUT_MS);
  const outer = init?.signal;
  if (outer) {
    if (outer.aborted) controller.abort(outer.reason);
    else outer.addEventListener('abort', () => controller.abort(outer.reason), { once: true });
  }
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

const client: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, { global: { fetch: fetchWithTimeout } });

// OAuth (PKCE) client. The main client keeps the default implicit flow so the
// email links it sends (opened on the web app) keep working. This client only
// lives for one sign-in: its code verifier and the session it obtains stay in
// memory, and the session is installed on the main client with setSession.
const oauthMemory = new Map<string, string>();
const oauthClient: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: fetchWithTimeout },
  auth: {
    flowType: 'pkce',
    storageKey: 'tricki-oauth',
    storage: {
      getItem: (key: string) => oauthMemory.get(key) ?? null,
      setItem: (key: string, value: string) => { oauthMemory.set(key, value); },
      removeItem: (key: string) => { oauthMemory.delete(key); },
    },
    persistSession: true,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

/** Installs an OAuth-obtained session on the main client (persisted, auto-refreshed). */
async function installSession(accessToken: string, refreshToken: string): Promise<AuthSession> {
  const { data, error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (error) throwAs(error);
  if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session after installing OAuth tokens' });
  return sessionToAuthSession(data.session);
}

/** Opens the provider URL, waits for the deep link and completes it; null when cancelled. */
async function runBrowserRoundTrip(authUrl: string | null | undefined): Promise<OAuthOutcome> {
  if (!authUrl) throwAs({ code: 'NO_URL', message: 'No authorization URL returned' });
  const callbackUrl = await openAndAwaitOAuthCallback(authUrl);
  if (callbackUrl === null) return 'cancelled';
  await supabaseService.auth.completeOAuthCallback(callbackUrl);
  return 'signed_in';
}

/** Suffix that makes each friendships Realtime channel topic unique. */
let friendshipChannelSeq = 0;

// ─── Error normalisation ──────────────────────────────────────────────────────

function toSupabaseError(raw: unknown): SupabaseError {
  if (raw !== null && typeof raw === 'object' && 'message' in raw) {
    const err = raw as Record<string, unknown>;
    return {
      code:    typeof err.code    === 'string' ? err.code    : 'UNKNOWN',
      message: typeof err.message === 'string' ? err.message : 'Unknown error',
      details: typeof err.details === 'string' ? err.details : null,
      hint:    typeof err.hint    === 'string' ? err.hint    : null,
    };
  }
  return { code: 'UNKNOWN', message: String(raw), details: null, hint: null };
}

function throwAs(raw: unknown): never {
  throw toSupabaseError(raw);
}

// ─── Row-to-domain mappers ────────────────────────────────────────────────────

function rowToProfile(row: Record<string, unknown>): UserProfile {
  return {
    id:          row.id          as string,
    username:    row.username    as string,
    displayName: row.display_name as string,
    avatarUrl:   (row.avatar_url  as string | null) ?? null,
    countryCode: (row.country_code as string | null) ?? null,
    bio:         (row.bio         as string | null) ?? null,
    rating:      row.rating      as number,
    createdAt:   row.created_at  as string,
    updatedAt:   row.updated_at  as string,
  };
}

function rowToStats(row: Record<string, unknown>): UserStats {
  return {
    userId:             row.user_id              as string,
    totalMatches:       row.total_matches        as number,
    wins:               row.wins                 as number,
    losses:             row.losses               as number,
    draws:              row.draws                as number,
    winStreak:          row.win_streak           as number,
    bestWinStreak:      row.best_win_streak      as number,
    totalMoves:         row.total_moves          as number,
    averageMoveTimeMs:  row.average_move_time_ms as number,
    lastMatchAt:        (row.last_match_at       as string | null) ?? null,
    updatedAt:          row.updated_at           as string,
  };
}

function defaultStats(userId: string): UserStats {
  return {
    userId,
    totalMatches:      0,
    wins:              0,
    losses:            0,
    draws:             0,
    winStreak:         0,
    bestWinStreak:     0,
    totalMoves:        0,
    averageMoveTimeMs: 0,
    lastMatchAt:       null,
    updatedAt:         new Date(0).toISOString(),
  };
}

// The `user_stats` join comes back as an object for a to-one FK relationship,
// but PostgREST can also return it as an array (or omit it entirely for a
// player with no recorded matches yet) depending on relationship inference.
function rowToStatsOrDefault(userId: string, raw: unknown): UserStats {
  const row: unknown = Array.isArray(raw) ? raw[0] : raw;
  if (row === null || row === undefined || typeof row !== 'object') {
    return defaultStats(userId);
  }
  return rowToStats(row as Record<string, unknown>);
}

function rowToRemoteMatch(row: Record<string, unknown>): RemoteMatch {
  return {
    id:              row.id               as string,
    mode:            row.mode             as RemoteMatch['mode'],
    playerXId:       (row.player_x_id    as string | null) ?? null,
    playerOId:       (row.player_o_id    as string | null) ?? null,
    playerXName:     row.player_x_name   as string,
    playerOName:     row.player_o_name   as string,
    result:          row.result          as RemoteMatch['result'],
    totalMoves:      row.total_moves     as number,
    durationSeconds: row.duration_seconds as number,
    ratingChangeX:   row.rating_change_x  as number,
    ratingChangeO:   row.rating_change_o  as number,
    startedAt:       row.started_at      as string,
    endedAt:         row.ended_at        as string,
    createdAt:       row.created_at      as string,
    isRated: ratedFromWire(row.is_rated),
  };
}

function rowToRemoteMatchMove(row: Record<string, unknown>): RemoteMatchMove {
  return {
    id:          row.id           as number,
    matchId:     row.match_id     as string,
    moveNumber:  row.move_number  as number,
    player:      row.player       as RemoteMatchMove['player'],
    macroRow:    row.macro_row    as number,
    macroCol:    row.macro_col    as number,
    microRow:    row.micro_row    as number,
    microCol:    row.micro_col    as number,
    timestampMs: row.timestamp_ms as number,
  };
}

function rpcPlayer(p: string): Player {
  return p.toUpperCase() as Player;
}

function jsonToActiveMatchSnapshot(json: Record<string, unknown>): ActiveMatchSnapshot {
  const moves = (json.moves as Record<string, unknown>[] | null) ?? [];
  return {
    id:                json.id as string,
    playerXId:         json.playerXId as string,
    playerOId:         json.playerOId as string,
    playerXName:       json.playerXName as string,
    playerOName:       json.playerOName as string,
    currentTurn:       rpcPlayer(json.currentTurn as string),
    timeRemainingX:    json.timeRemainingX as number,
    timeRemainingO:    json.timeRemainingO as number,
    lastTurnStartedAt: json.lastTurnStartedAt as string,
    turnElapsedSeconds: (json.turnElapsedSeconds as number | undefined) ?? 0,
    elapsedSeconds:    typeof json.elapsedSeconds === 'number' ? json.elapsedSeconds : undefined,
    timeControl: timeControlFromWire({
      // Not stored for unlimited matches nor for those started before the column existed.
      timeControlSeconds: (json.baseSeconds as number | null | undefined)
        ?? Math.max(json.timeRemainingX as number, json.timeRemainingO as number),
      incrementSeconds: (json.incrementSeconds as number | undefined) ?? 0,
      unlimited: (json.isUnlimited as boolean | undefined) ?? false,
    }),
    isRated:           ratedFromWire(json.isRated),
    moveCount:         json.moveCount as number,
    moves: moves.map((m) => ({
      moveNumber: m.moveNumber as number,
      player:     rpcPlayer(m.player as string),
      sb:         m.sb as number,
      cell:       m.cell as number,
    })),
  };
}

function jsonToOnlineMoveResult(json: Record<string, unknown>): OnlineMoveResult {
  const winner = json.winner as string | null;
  return {
    ok:               json.ok as boolean,
    ignored:          (json.ignored as boolean | undefined) ?? false,
    moveCount:        json.move_count as number,
    nextTurn:         rpcPlayer(json.next_turn as string),
    timeRemainingX:   json.time_remaining_x as number,
    timeRemainingO:   json.time_remaining_o as number,
    subWinner:        json.sub_winner ? rpcPlayer(json.sub_winner as string) : null,
    gameOver:         Boolean(json.game_over),
    winner:           winner === null ? null : winner === 'draw' ? 'draw' : rpcPlayer(winner),
  };
}

function jsonToMatchTerminationResult(json: Record<string, unknown>): MatchTerminationResult {
  return {
    ok:                json.ok as boolean,
    winner:            rpcPlayer(json.winner as string),
    terminationReason: json.termination_reason as MatchTerminationResult['terminationReason'],
    matchId:           json.match_id as string,
  };
}

function jsonToRegisterModelResult(json: unknown): RegisterModelResult {
  if (json !== null && typeof json === 'object') {
    const row = json as Record<string, unknown>;
    if (typeof row.model_hash === 'string' && typeof row.registered_at === 'string') {
      return { modelHash: row.model_hash, registeredAt: row.registered_at };
    }
  }
  return throwAs({ code: 'INVALID_RESPONSE', message: 'register_ai_model returned an unexpected payload' });
}

function jsonToVerifiedStanding(json: unknown): VerifiedTournamentStanding | null {
  if (json === null || typeof json !== 'object') return null;
  const row = json as Record<string, unknown>;
  if (
    typeof row.model_hash !== 'string' || typeof row.creator_user_id !== 'string' || typeof row.name !== 'string' ||
    typeof row.wins !== 'number' || typeof row.losses !== 'number' || typeof row.draws !== 'number'
  ) {
    return null;
  }
  return {
    modelHash: row.model_hash, creatorUserId: row.creator_user_id, name: row.name,
    wins: row.wins, losses: row.losses, draws: row.draws,
  };
}

function jsonToSubmitTournamentResult(json: unknown): SubmitTournamentResultsResult {
  if (json !== null && typeof json === 'object') {
    const row = json as Record<string, unknown>;
    if (
      typeof row.tournament_id === 'string' && typeof row.submitted_at === 'string' &&
      typeof row.total_matches === 'number' && Array.isArray(row.standings)
    ) {
      const standings = row.standings.map(jsonToVerifiedStanding);
      if (standings.every((s): s is VerifiedTournamentStanding => s !== null)) {
        return {
          tournamentId: row.tournament_id, submittedAt: row.submitted_at,
          totalMatches: row.total_matches, standings,
        };
      }
    }
  }
  return throwAs({ code: 'INVALID_RESPONSE', message: 'submit_tournament_results returned an unexpected payload' });
}

function invalidResponse(source: string): never {
  return throwAs({ code: 'INVALID_RESPONSE', message: `${source} returned an unexpected payload` });
}

// ─── Admin mappers (admin_* RPCs, 20260926000001_admin_console.sql) ─────────

/** Admin RPCs raise the code as the message; surface it as the error code too. */
function throwAdminError(raw: unknown): never {
  const err = toSupabaseError(raw);
  throw err.message === 'NOT_ADMIN' ? { ...err, code: 'NOT_ADMIN' } : err;
}

function jsonToAdminCount(json: unknown): AdminCount | null {
  if (json === null || typeof json !== 'object') return null;
  const row = json as Record<string, unknown>;
  if (typeof row.total !== 'number' || typeof row.last_30d !== 'number') return null;
  return { total: row.total, last30d: row.last_30d };
}

function jsonToUsageMetrics(json: unknown): AdminUsageMetrics {
  if (json === null || typeof json !== 'object') return invalidResponse('admin_usage_metrics');
  const row = json as Record<string, unknown>;
  const registeredUsers = jsonToAdminCount(row.registered_users);
  const guestUsers = jsonToAdminCount(row.guest_users);
  const finishedMatches = jsonToAdminCount(row.finished_matches);
  const registeredModels = jsonToAdminCount(row.registered_models);
  const tournamentResults = jsonToAdminCount(row.tournament_results);
  const onlineTournaments = jsonToAdminCount(row.online_tournaments);
  if (!registeredUsers || !guestUsers || !finishedMatches || !registeredModels || !tournamentResults || !onlineTournaments) {
    return invalidResponse('admin_usage_metrics');
  }
  return { registeredUsers, guestUsers, finishedMatches, registeredModels, tournamentResults, onlineTournaments };
}

function jsonToAdminUserRow(json: unknown): AdminUserRow | null {
  if (json === null || typeof json !== 'object') return null;
  const row = json as Record<string, unknown>;
  if (
    typeof row.user_id !== 'string' || typeof row.username !== 'string' || typeof row.created_at !== 'string' ||
    typeof row.rating !== 'number' || typeof row.matches_played !== 'number' || typeof row.models_registered !== 'number'
  ) {
    return null;
  }
  return {
    userId: row.user_id, username: row.username,
    displayName: typeof row.display_name === 'string' ? row.display_name : null,
    createdAt: row.created_at, rating: row.rating,
    matchesPlayed: row.matches_played, modelsRegistered: row.models_registered,
  };
}

function jsonToAdminUserPage(json: unknown): AdminUserPage {
  if (json !== null && typeof json === 'object') {
    const page = json as Record<string, unknown>;
    if (Array.isArray(page.rows) && typeof page.total === 'number') {
      const rows = page.rows.map(jsonToAdminUserRow);
      if (rows.every((r): r is AdminUserRow => r !== null)) return { rows, total: page.total };
    }
  }
  return invalidResponse('admin_list_users');
}

function jsonToDownloadMetrics(json: unknown): DownloadMetrics {
  if (json !== null && typeof json === 'object') {
    const row = json as Record<string, unknown>;
    const byPlatform = row.by_platform !== null && typeof row.by_platform === 'object'
      ? row.by_platform as Record<string, unknown>
      : {};
    const windows = jsonToAdminCount(byPlatform.windows);
    const macos = jsonToAdminCount(byPlatform.macos);
    const linux = jsonToAdminCount(byPlatform.linux);
    if (typeof row.total === 'number' && typeof row.last_30d === 'number' && windows && macos && linux) {
      return { total: row.total, last30d: row.last_30d, byPlatform: { windows, macos, linux } };
    }
  }
  return invalidResponse('admin_download_metrics');
}

/** Rooms listed by older versions only say their time class. */
function listedBaseSeconds(timeClass: string, stored: number | null): number | null {
  if (stored !== null || (timeClass !== 'blitz' && timeClass !== 'rapid')) return stored;
  return startSeconds(TIME_PRESETS[timeClass]);
}

function rowToRoomListing(row: Record<string, unknown>): RoomListing {
  return {
    id:          row.id           as string,
    code:        row.code         as string,
    hostName:    row.host_name    as string,
    hostId:      (row.host_id as string | null) ?? null,
    hostElo:     row.host_elo     as number,
    timeControl: row.time_control as RoomListing['timeControl'],
    exactTime: listedTimeLabel(
      (row.base_seconds as number | null | undefined) ?? null,
      (row.increment_seconds as number | null | undefined) ?? null,
    ),
    baseSeconds: listedBaseSeconds(row.time_control as string, (row.base_seconds as number | null | undefined) ?? null),
    status:      row.status       as RoomListing['status'],
    createdAt:   row.created_at   as string,
    isPublic:    (row.is_public as boolean) ?? false,
  };
}

function sessionToAuthSession(session: Session): AuthSession {
  return {
    userId:       session.user.id,
    email:        session.user.email ?? '',
    accessToken:  session.access_token,
    refreshToken: session.refresh_token,
    expiresAt:    session.expires_at ?? 0,
    isAnonymous:  session.user.is_anonymous ?? false,
  };
}

// ─── Service object ───────────────────────────────────────────────────────────

// Emails always contain '@' and usernames never do, so that alone decides
// whether a lookup is needed. get_email_for_credentials only returns the email
// for a correct password (and is throttled per username), so any miss fails
// with the same message Supabase returns for a wrong password.
async function resolveSignInEmail(identifier: string, password: string): Promise<string> {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) return trimmed;
  const { data, error } = await client.rpc('get_email_for_credentials', { p_username: trimmed, p_password: password });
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

  // ── Auth ───────────────────────────────────────────────────────────────────

  auth: {
    // Returns `null` (not an error) when Supabase's project requires email
    // confirmation — `data.session` is legitimately absent until the user
    // clicks the confirmation link, so the caller shows a "check your email"
    // state instead of a hard failure.
    async signUp(email: string, password: string, username: string): Promise<AuthSession | null> {
      try {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { data: { username }, emailRedirectTo: `${webAppUrl}/confirmed` },
        });
        if (error) throwAs(error);
        // The handle_new_user trigger reads options.data.username into
        // profiles.username — no client-side update needed (it would fail under
        // RLS anyway while confirmation is pending).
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
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throwAs(error);
        if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session returned after sign-in' });
        return sessionToAuthSession(data.session);
      } catch (err) {
        throwAs(err);
      }
    },

    async signInAnonymously(): Promise<AuthSession> {
      try {
        const { data, error } = await client.auth.signInAnonymously();
        if (error) throwAs(error);
        if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session returned after anonymous sign-in' });
        return sessionToAuthSession(data.session);
      } catch (err) {
        throwAs(err);
      }
    },

    async signOut(): Promise<void> {
      try {
        // A guest account is throwaway: delete it while its session can still ask.
        // Best effort — the server also purges expired guests on a schedule.
        const { data } = await client.auth.getSession();
        if (data.session?.user.is_anonymous) await client.rpc('delete_guest_account');
        const { error } = await client.auth.signOut();
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async getCurrentSession(): Promise<AuthSession | null> {
      try {
        const { data, error } = await client.auth.getSession();
        if (error) throwAs(error);
        return data.session ? sessionToAuthSession(data.session) : null;
      } catch (err) {
        throwAs(err);
      }
    },

    // Returns an unsubscribe function
    onAuthStateChange(callback: (session: AuthSession | null) => void): () => void {
      const { data: { subscription } } = client.auth.onAuthStateChange(
        (_event: AuthChangeEvent, session: Session | null) => {
          callback(session ? sessionToAuthSession(session) : null);
        }
      );
      return () => subscription.unsubscribe();
    },

    // Google/GitHub sign-in: system browser + tricki://auth/callback deep link.
    // Resolves 'signed_in' or 'cancelled'; provider/exchange failures throw.
    async signInWithOAuth(provider: OAuthProvider): Promise<OAuthOutcome> {
      try {
        localStorage.removeItem('tricki_no_remember');
        const { data, error } = await oauthClient.auth.signInWithOAuth({
          provider,
          options: { redirectTo: OAUTH_REDIRECT_URL, skipBrowserRedirect: true },
        });
        if (error) throwAs(error);
        return await runBrowserRoundTrip(data.url);
      } catch (err) {
        throwAs(err);
      }
    },

    // Exchanges a PKCE code (single use) and installs the session on the main client.
    async exchangeCodeForSession(code: string): Promise<AuthSession> {
      try {
        const { data, error } = await oauthClient.auth.exchangeCodeForSession(code);
        if (error) throwAs(error);
        if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session returned after code exchange' });
        return await installSession(data.session.access_token, data.session.refresh_token);
      } catch (err) {
        throwAs(err);
      }
    },

    // Completes a callback URL: provider error, PKCE code (sign-in) or implicit
    // tokens (linkIdentity on the main client).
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

    // Links a provider to the current (anonymous) user, keeping its auth.uid().
    async linkIdentity(provider: OAuthProvider): Promise<OAuthOutcome> {
      try {
        const { data, error } = await client.auth.linkIdentity({
          provider,
          options: { redirectTo: OAUTH_REDIRECT_URL, skipBrowserRedirect: true },
        });
        if (error) throwAs(error);
        return await runBrowserRoundTrip(data.url);
      } catch (err) {
        throwAs(err);
      }
    },

    async resetPasswordForEmail(email: string): Promise<void> {
      try {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: `${webAppUrl}/reset-password`,
        });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    /** Providers the signed-in account can enter with. */
    async getLinkedProviders(): Promise<OAuthProvider[]> {
      try {
        const { data, error } = await client.auth.getUserIdentities();
        if (error) throwAs(error);
        return (['google', 'github'] as const).filter((p) => data.identities.some((i) => i.provider === p));
      } catch (err) {
        throwAs(err);
      }
    },

    async updatePassword(newPassword: string): Promise<void> {
      try {
        const { error } = await client.auth.updateUser({ password: newPassword });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    // Deletes the account and its data on the server for good, then the stored session.
    async deleteAccount(): Promise<void> {
      try {
        const { error } = await client.rpc('delete_my_account');
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
      // The user is already gone: a failure here must not look like a failed deletion.
      await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    },
  },

  // ── Profile ────────────────────────────────────────────────────────────────

  profile: {
    async getProfile(userId: string): Promise<UserProfile> {
      try {
        const { data, error } = await client
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .single();
        if (error) throwAs(error);
        return rowToProfile(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    /** Saved avatars by account id. Ids without a profile come back as null. */
    async getAvatars(userIds: string[]): Promise<Record<string, string | null>> {
      try {
        const { data, error } = await client.from('profiles').select('id, avatar_url').in('id', userIds);
        if (error) throwAs(error);
        const saved = new Map((data ?? []).map((row) => [row.id as string, (row.avatar_url as string | null) ?? null]));
        return Object.fromEntries(userIds.map((id) => [id, saved.get(id) ?? null]));
      } catch (err) {
        throwAs(err);
      }
    },

    async updateProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile> {
      try {
        // Map camelCase domain fields back to snake_case DB columns
        const dbUpdates: Record<string, unknown> = {};
        if (updates.username    !== undefined) dbUpdates.username     = updates.username;
        // display_name always mirrors username (also enforced by a DB trigger).
        const displayName = updates.username ?? updates.displayName;
        if (displayName !== undefined) dbUpdates.display_name = displayName;
        if (updates.avatarUrl   !== undefined) dbUpdates.avatar_url   = updates.avatarUrl;
        if (updates.countryCode !== undefined) dbUpdates.country_code = updates.countryCode;
        if (updates.bio         !== undefined) dbUpdates.bio          = updates.bio;

        const { data, error } = await client
          .from('profiles')
          .update(dbUpdates)
          .eq('id', userId)
          .select()
          .single();
        if (error) throwAs(error);
        return rowToProfile(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async searchProfiles(query: string, limit = 10): Promise<UserProfile[]> {
      try {
        const { data, error } = await client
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
      const { data } = await client
        .from('profiles')
        .select('id')
        .eq('username', username)
        .maybeSingle();
      return data === null;
    },
  },

  // ── Stats ──────────────────────────────────────────────────────────────────

  stats: {
    async getUserStats(userId: string): Promise<UserStats> {
      try {
        const { data, error } = await client
          .from('user_stats')
          .select('*')
          .eq('user_id', userId)
          .single();
        if (error) throwAs(error);
        return rowToStats(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async getGlobalRanking(limit = 50, offset = 0): Promise<RankingEntry[]> {
      try {
        const { data, error } = await client
          .from('profiles')
          .select('*, user_stats(*)')
          .eq('is_guest', false)
          .order('rating', { ascending: false })
          .range(offset, offset + limit - 1);
        if (error) throwAs(error);

        return (data as Record<string, unknown>[]).map((row, index) => ({
          profile: rowToProfile(row),
          stats:   rowToStatsOrDefault(row.id as string, row.user_stats),
          rank:    offset + index + 1,
        }));
      } catch (err) {
        throwAs(err);
      }
    },

    /** Online matches between two accounts, from the side of the first. */
    async getHeadToHead(userId: string, friendId: string): Promise<HeadToHead> {
      try {
        const { data, error } = await client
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
        const { data, error } = await client.from('profiles').select('*, user_stats(*)').eq('id', userId).single();
        if (error) throwAs(error);
        const row = data as Record<string, unknown>;
        const profile = rowToProfile(row);
        // Same order as the list: rating, then id.
        const above = await client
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

  // ── Matches ────────────────────────────────────────────────────────────────

  matches: {
    async saveMatch(matchData: RemoteMatch): Promise<RemoteMatch> {
      try {
        const dbRow = {
          id:               matchData.id,
          mode:             matchData.mode,
          player_x_id:      matchData.playerXId,
          player_o_id:      matchData.playerOId,
          player_x_name:    matchData.playerXName,
          player_o_name:    matchData.playerOName,
          result:           matchData.result,
          total_moves:      matchData.totalMoves,
          duration_seconds: matchData.durationSeconds,
          rating_change_x:  matchData.ratingChangeX,
          rating_change_o:  matchData.ratingChangeO,
          started_at:       matchData.startedAt,
          ended_at:         matchData.endedAt,
        };

        const { data, error } = await client
          .from('matches')
          .insert(dbRow)
          .select()
          .single();
        if (error) throwAs(error);
        return rowToRemoteMatch(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    /** The stored row of a finished match, or null while the server has not archived it yet. */
    async findMatch(matchId: string): Promise<RemoteMatch | null> {
      try {
        const { data, error } = await client.from('matches').select('*').eq('id', matchId).maybeSingle();
        if (error) throwAs(error);
        return data ? rowToRemoteMatch(data as Record<string, unknown>) : null;
      } catch (err) {
        throwAs(err);
      }
    },

    async getMatch(matchId: string): Promise<RemoteMatch> {
      try {
        const { data, error } = await client
          .from('matches')
          .select('*')
          .eq('id', matchId)
          .single();
        if (error) throwAs(error);
        return rowToRemoteMatch(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async getUserMatches(userId: string, filters?: MatchFilter): Promise<RemoteMatch[]> {
      try {
        let query = client
          .from('matches')
          .select('*')
          .or(`player_x_id.eq.${userId},player_o_id.eq.${userId}`)
          .order('created_at', { ascending: false });

        if (filters?.mode)     query = query.eq('mode', filters.mode);
        if (filters?.result)   query = query.eq('result', filters.result);
        if (filters?.fromDate) query = query.gte('created_at', filters.fromDate);
        if (filters?.toDate)   query = query.lte('created_at', filters.toDate);
        if (filters?.limit)    query = query.limit(filters.limit);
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

    async getMatchMoves(matchId: string): Promise<RemoteMatchMove[]> {
      try {
        const { data, error } = await client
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
      }>
    ): Promise<void> {
      if (moves.length === 0) return;
      try {
        const rows = moves.map((m) => ({
          match_id:    matchId,
          move_number: m.moveNumber,
          player:      m.player,
          macro_row:   m.macroRow,
          macro_col:   m.macroCol,
          micro_row:   m.microRow,
          micro_col:   m.microCol,
          timestamp_ms: m.timestampMs,
        }));
        const { error } = await client.from('match_moves').insert(rows);
        if (error) throwAs(error);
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
        const { error } = await client.rpc('start_online_match', {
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
        const { data, error } = await client.rpc('get_active_match');
        if (error) throwAs(error);
        if (!data) return null;
        return jsonToActiveMatchSnapshot(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async submitOnlineMove(matchId: string, moveNumber: number, sb: number, cell: number): Promise<OnlineMoveResult> {
      try {
        const { data, error } = await client.rpc('submit_online_move', {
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
        const { data, error } = await client.rpc('resign_online_match', { p_match_id: matchId });
        if (error) throwAs(error);
        return jsonToMatchTerminationResult(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async claimOnlineTimeout(matchId: string): Promise<MatchTerminationResult> {
      try {
        const { data, error } = await client.rpc('claim_online_timeout', { p_match_id: matchId });
        if (error) throwAs(error);
        return jsonToMatchTerminationResult(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    async claimOnlineAbandonment(matchId: string): Promise<MatchTerminationResult> {
      try {
        const { data, error } = await client.rpc('claim_online_abandonment', { p_match_id: matchId });
        if (error) throwAs(error);
        return jsonToMatchTerminationResult(data as Record<string, unknown>);
      } catch (err) {
        throwAs(err);
      }
    },

    /** Tells the server that this player is at the match. See `guardMatchPresence`. */
    async touchOnlineMatch(matchId: string): Promise<void> {
      try {
        const { error } = await client.rpc('touch_online_match', { p_match_id: matchId });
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
      const channel = client.channel(`presence:match:${matchId}`, {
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
        void client.removeChannel(channel);
      };
    },
  },

  // ── AI models ──────────────────────────────────────────────────────────────

  models: {
    // Registers a custom AI model (see register_ai_model in
    // supabase/migrations/20260921000001_ai_models_registry.sql). `irJson` must be
    // the exact signed IR string: the server hashes those bytes itself, and the
    // caller compares the returned hash with its own to detect any mismatch.
    // Idempotent for the same user and bytes. Rejects with a SupabaseError whose
    // `message` is one of RegisterModelErrorCode (`UNSUPPORTED_BLOCK` when the IR
    // uses a removed black-box block, see 20260925000001_purge_black_box_models.sql).
    async registerModel(irJson: string, name: string): Promise<RegisterModelResult> {
      try {
        const { data, error } = await client.rpc('register_ai_model', { p_ir_json: irJson, p_name: name });
        if (error) throwAs(error);
        return jsonToRegisterModelResult(data);
      } catch (err) {
        throwAs(err);
      }
    },
  },

  // ── Admin console ──────────────────────────────────────────────────────────
  // Admin-only reads (see supabase/migrations/20260926000001_admin_console.sql).
  // The server re-checks is_admin() on every call; the client flag only drives
  // visibility. Non-admin calls reject with a SupabaseError whose `code` and
  // `message` are `NOT_ADMIN` (AdminErrorCode).

  admin: {
    async isAdmin(): Promise<boolean> {
      try {
        const { data, error } = await client.rpc('is_admin');
        if (error) throwAs(error);
        if (typeof data !== 'boolean') return invalidResponse('is_admin');
        return data;
      } catch (err) {
        throwAs(err);
      }
    },

    async usageMetrics(): Promise<AdminUsageMetrics> {
      try {
        const { data, error } = await client.rpc('admin_usage_metrics');
        if (error) throwAdminError(error);
        return jsonToUsageMetrics(data);
      } catch (err) {
        throwAdminError(err);
      }
    },

    async listUsers(query: AdminListUsersQuery): Promise<AdminUserPage> {
      try {
        const { data, error } = await client.rpc('admin_list_users', {
          p_search:         query.search.trim(),
          p_include_guests: query.includeGuests,
          p_limit:          Math.min(Math.max(Math.trunc(query.limit), 1), ADMIN_USERS_PAGE_SIZE),
          p_offset:         Math.max(Math.trunc(query.offset), 0),
        });
        if (error) throwAdminError(error);
        return jsonToAdminUserPage(data);
      } catch (err) {
        throwAdminError(err);
      }
    },

    async downloadMetrics(): Promise<DownloadMetrics> {
      try {
        const { data, error } = await client.rpc('admin_download_metrics');
        if (error) throwAdminError(error);
        return jsonToDownloadMetrics(data);
      } catch (err) {
        throwAdminError(err);
      }
    },
  },

  // ── Tournaments ────────────────────────────────────────────────────────────

  tournaments: {
    // Uploads the final standings of a local tournament (see
    // submit_tournament_results in supabase/migrations/20260921000002_tournament_results.sql).
    // The server rejects the WHOLE upload unless every model_hash was registered
    // by the claimed creator_user_id. Write-once per tournament; re-sending an
    // identical upload as the same user returns the stored record. Rejects with a
    // SupabaseError whose `message` is one of SubmitTournamentResultsErrorCode.
    async submitResults(payload: TournamentResultsUpload): Promise<SubmitTournamentResultsResult> {
      try {
        const { data, error } = await client.rpc('submit_tournament_results', {
          p_payload: {
            tournament_id: payload.tournamentId,
            games_per_pairing: payload.gamesPerPairing,
            total_matches: payload.totalMatches,
            standings: payload.standings.map((s) => ({
              model_hash:      s.modelHash,
              creator_user_id: s.creatorUserId,
              name:            s.name,
              wins:            s.wins,
              losses:          s.losses,
              draws:           s.draws,
            })),
          },
        });
        if (error) throwAs(error);
        return jsonToSubmitTournamentResult(data);
      } catch (err) {
        throwAs(err);
      }
    },
  },

  // ── Online tournaments ─────────────────────────────────────────────────────
  // Ledger + event broker for multi-device tournaments (see
  // supabase/migrations/20260923000001_online_tournaments.sql and
  // 20260924000001_tournament_series.sql). Nothing here plays a match: games
  // run on participant devices and are reported when finished. RPCs reject with a SupabaseError whose `message` is one of
  // OnlineTournamentErrorCode.

  onlineTournaments: {
    // Registered, playable (not retired) models of every author, newest first, with the creator's
    // display name (task 1.3 community read policy). No IR: use getModel().
    async listCommunityModels(limit = 50): Promise<CommunityModel[]> {
      try {
        const { data, error } = await client
          .from('ai_models')
          .select('model_hash, name, creator_user_id, registered_at, status, retired_reason')
          .eq('status', 'active')
          .order('registered_at', { ascending: false })
          .limit(limit);
        if (error) throwAs(error);
        const rows = (data ?? []) as Record<string, unknown>[];
        const creators = [...new Set(rows.map((r) => r.creator_user_id).filter((v): v is string => typeof v === 'string'))];
        const names = new Map<string, string>();
        if (creators.length > 0) {
          const { data: profiles, error: profileError } = await client
            .from('profiles')
            .select('id, display_name')
            .in('id', creators);
          if (profileError) throwAs(profileError);
          for (const p of (profiles ?? []) as Record<string, unknown>[]) {
            if (typeof p.id === 'string' && typeof p.display_name === 'string') names.set(p.id, p.display_name);
          }
        }
        return parseAll(rows, (r) => parseCommunityModel(r, names)) ?? invalidResponse('ai_models');
      } catch (err) {
        throwAs(err);
      }
    },

    // One registered model with its exact IR bytes (what the native engine plays).
    async getModel(modelHash: string): Promise<CommunityModelDetail> {
      try {
        const { data, error } = await client
          .from('ai_models')
          .select('model_hash, name, creator_user_id, registered_at, status, retired_reason, ir_json')
          .eq('model_hash', modelHash)
          .single();
        if (error) throwAs(error);
        const row = data as Record<string, unknown>;
        const model = parseCommunityModel(row, new Map());
        if (model === null || typeof row.ir_json !== 'string') return invalidResponse('ai_models');
        return { ...model, irJson: row.ir_json };
      } catch (err) {
        throwAs(err);
      }
    },

    // Tournaments visible to the caller (public ones plus their own), newest first.
    async list(statuses?: readonly OnlineTournamentStatus[]): Promise<OnlineTournament[]> {
      try {
        let query = client
          .from('online_tournaments')
          .select('*, tournament_participants!tournament_participants_tournament_id_fkey(user_id)')
          .order('created_at', { ascending: false })
          .limit(100);
        if (statuses !== undefined && statuses.length > 0) query = query.in('status', [...statuses]);
        const { data, error } = await query;
        if (error) throwAs(error);
        return parseAll(data, (r) => parseOnlineTournament(r)) ?? invalidResponse('online_tournaments');
      } catch (err) {
        throwAs(err);
      }
    },

    async get(tournamentId: string): Promise<OnlineTournament> {
      try {
        const { data, error } = await client
          .from('online_tournaments')
          .select('*, tournament_participants!tournament_participants_tournament_id_fkey(user_id)')
          .eq('id', tournamentId)
          .single();
        if (error) throwAs(error);
        return parseOnlineTournament(data) ?? invalidResponse('online_tournaments');
      } catch (err) {
        throwAs(err);
      }
    },

    // Roster in entry order (the order every node derives the schedule from).
    async listParticipants(tournamentId: string): Promise<OnlineTournamentParticipant[]> {
      try {
        const { data, error } = await client
          .from('tournament_participants')
          .select('*')
          .eq('tournament_id', tournamentId)
          .order('registered_at', { ascending: true })
          .order('participant_id', { ascending: true });
        if (error) throwAs(error);
        return parseAll(data, parseParticipant) ?? invalidResponse('tournament_participants');
      } catch (err) {
        throwAs(err);
      }
    },

    async listMatches(tournamentId: string): Promise<OnlineTournamentMatch[]> {
      try {
        const { data, error } = await client
          .from('tournament_matches')
          .select('*')
          .eq('tournament_id', tournamentId)
          .order('created_at', { ascending: true });
        if (error) throwAs(error);
        return parseAll(data, parseMatch) ?? invalidResponse('tournament_matches');
      } catch (err) {
        throwAs(err);
      }
    },

    // Creates a room in `registering`; with a modelHash the host's agent is
    // entered in the same transaction (a rejected entry creates nothing).
    async create(input: CreateOnlineTournamentInput): Promise<CreateOnlineTournamentResult> {
      try {
        const { data, error } = await client.rpc('create_online_tournament', {
          p_title: input.title,
          p_max_participants: input.maxParticipants,
          p_is_public: input.isPublic,
          p_model_hash: input.modelHash,
          p_games_per_pairing: input.gamesPerPairing,
          p_absence_timeout_minutes: input.absenceTimeoutMinutes,
        });
        if (error) throwAs(error);
        const json = (data ?? {}) as Record<string, unknown>;
        const participant = json.participant === null ? null : parseParticipant(json.participant);
        const tournament = parseOnlineTournament(json.tournament, participant === null ? [] : [participant.userId]);
        if (tournament === null || (json.participant !== null && participant === null)) {
          return invalidResponse('create_online_tournament');
        }
        return { tournament, participant };
      } catch (err) {
        throwAs(err);
      }
    },

    // Enters the caller's registered model. The server checks the hash is
    // registered by the caller and that they have no other entry.
    async join(tournamentId: string, modelHash: string): Promise<OnlineTournamentParticipant> {
      try {
        const { data, error } = await client.rpc('join_online_tournament', {
          p_tournament_id: tournamentId,
          p_model_hash: modelHash,
        });
        if (error) throwAs(error);
        return parseParticipant(data) ?? invalidResponse('join_online_tournament');
      } catch (err) {
        throwAs(err);
      }
    },

    // Host only: ends a room that is not completed yet (recorded matches are kept).
    async cancel(tournamentId: string): Promise<void> {
      try {
        const { error } = await client.rpc('cancel_online_tournament', { p_tournament_id: tournamentId });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    // Host only: closes registration and moves the room to `in_progress`.
    async start(tournamentId: string): Promise<void> {
      try {
        const { error } = await client.rpc('start_online_tournament', { p_tournament_id: tournamentId });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    // Records one game of a series played on this device. Idempotent for an identical re-report.
    async reportMatch(input: ReportTournamentMatchInput): Promise<ReportTournamentMatchResult> {
      try {
        const { data, error } = await client.rpc('report_tournament_match', {
          p_tournament_id: input.tournamentId,
          p_player_x_id: input.playerXId,
          p_player_o_id: input.playerOId,
          p_game_index: input.gameIndex,
          p_model_x_hash: input.modelXHash,
          p_model_o_hash: input.modelOHash,
          p_winner: input.winner,
          p_move_log: input.moveLog,
          p_seed: input.seed,
          p_budget_version: input.budgetVersion,
          p_moves_hash: input.movesHash,
          p_timed_out: input.timedOut,
        });
        if (error) throwAs(error);
        return parseReportResult(data) ?? invalidResponse('report_tournament_match');
      } catch (err) {
        throwAs(err);
      }
    },

    // Submits this device's replay of a game someone else reported. The server
    // compares it with the recorded one and decides who may do it.
    async submitVerification(input: SubmitGameVerificationInput): Promise<GameVerificationStatus> {
      try {
        const { data, error } = await client.rpc('submit_game_verification', {
          p_match_id: input.matchId,
          p_winner: input.winner,
          p_move_log: input.moveLog,
          p_budget_version: input.budgetVersion,
        });
        if (error) throwAs(error);
        return parseVerificationStatus((data as Record<string, unknown> | null)?.verification_status) ?? invalidResponse('submit_game_verification');
      } catch (err) {
        throwAs(err);
      }
    },

    // Re-derives the totals once a timeout has passed; resolves true when the tournament is completed.
    async settle(tournamentId: string): Promise<boolean> {
      try {
        const { data, error } = await client.rpc('settle_online_tournament', { p_tournament_id: tournamentId });
        if (error) throwAs(error);
        return data === true;
      } catch (err) {
        throwAs(err);
      }
    },

    // Any insert/update/delete on online_tournaments (lobby refresh signal).
    subscribeToLobby(onChange: () => void): () => void {
      const channel = client
        .channel('online-tournaments-lobby')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'online_tournaments' }, () => onChange())
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tournament_participants' }, () => onChange())
        .subscribe();
      return () => {
        void client.removeChannel(channel);
      };
    },

    // Row changes of one tournament: status, roster and reported matches.
    subscribeToTournament(
      tournamentId: string,
      handlers: {
        onTournamentChange: () => void;
        onParticipant: (p: OnlineTournamentParticipant) => void;
        onMatch: (m: OnlineTournamentMatch) => void;
      },
    ): () => void {
      const filter = `tournament_id=eq.${tournamentId}`;
      const channel = client
        .channel(`online-tournament-rows:${tournamentId}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'online_tournaments', filter: `id=eq.${tournamentId}` },
          () => handlers.onTournamentChange(),
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tournament_participants', filter }, (payload) => {
          // A DELETE (account removed) carries no `new` row: signal a full re-sync instead.
          const p = parseParticipant(payload.new);
          if (p !== null) handlers.onParticipant(p);
          else handlers.onTournamentChange();
        })
        // Inserted when reported, updated when verified.
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tournament_matches', filter }, (payload) => {
          const m = parseMatch(payload.new);
          if (m !== null) handlers.onMatch(m);
        })
        .subscribe();
      return () => {
        void client.removeChannel(channel);
      };
    },

    // Raw broadcast channel `tournament:<id>` for the result bus. Typed
    // parsing/validation of payloads lives in tournamentBus.service.ts. Own
    // broadcasts are echoed back (self: true) so every node renders from the
    // same stream. The channel is private: Realtime Authorization policies on
    // realtime.messages (20260923000001) let only viewers listen and only
    // entrants/host send.
    openBroadcast(
      tournamentId: string,
      onMessage: (event: string, payload: unknown) => void,
    ): { send: (event: string, payload: unknown) => Promise<void>; close: () => void } {
      const channel = client.channel(`tournament:${tournamentId}`, { config: { private: true, broadcast: { self: true } } });
      for (const event of Object.values(TOURNAMENT_BUS_EVENTS)) {
        channel.on('broadcast', { event }, (msg: { payload?: unknown }) => onMessage(event, msg.payload));
      }
      channel.subscribe();
      return {
        send: async (event, payload) => {
          await channel.send({ type: 'broadcast', event, payload });
        },
        close: () => {
          void client.removeChannel(channel);
        },
      };
    },
  },

  // ── Rooms ──────────────────────────────────────────────────────────────────

  rooms: {
    async create(data: { code: string; hostName: string; hostElo: number; timeControl: TimeControl; isPublic?: boolean; hostId?: string | null }): Promise<RoomListing> {
      try {
        const { data: row, error } = await client
          .from('rooms')
          .insert({
            code:         data.code,
            host_name:    data.hostName,
            host_elo:     data.hostElo,
            time_control: timeControlKey(data.timeControl),
            base_seconds: data.timeControl.unlimited ? null : data.timeControl.baseSeconds,
            increment_seconds: data.timeControl.unlimited ? null : data.timeControl.incrementSeconds,
            status:       'waiting',
            is_public:    data.isPublic ?? false,
            host_id:      data.hostId ?? null,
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
        const { error } = await client
          .from('rooms')
          .update({ status })
          .eq('code', code);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async delete(code: string): Promise<void> {
      try {
        const { error } = await client
          .from('rooms')
          .delete()
          .eq('code', code);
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
        const { error } = await client
          .from('rooms')
          .delete()
          .eq('host_id', hostId)
          .eq('status', 'waiting');
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async listWaiting(): Promise<RoomListing[]> {
      try {
        const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
        const { data, error } = await client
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
      const channel = client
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
              // Room left waiting state — treat as removal from listing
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
        void client.removeChannel(channel);
      };
    },
  },

  // ── Achievements ───────────────────────────────────────────────────────────

  achievements: {
    async getAll(userId: string): Promise<AchievementWithStatus[]> {
      try {
        const [catalogRes, unlockedRes] = await Promise.all([
          client.from('achievements').select('*').order('category'),
          client.from('user_achievements').select('*').eq('user_id', userId),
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
            emoji:       row.emoji       as string,
            name:        row.name        as string,
            description: row.description as string,
            category:    row.category    as Achievement['category'],
            isHidden:    row.is_hidden   as boolean,
            unlocked:    unlockedAt !== null,
            unlockedAt,
          };
        });
      } catch (err) {
        throwAs(err);
      }
    },

    async getUserUnlocked(userId: string): Promise<UserAchievement[]> {
      try {
        const { data, error } = await client
          .from('user_achievements')
          .select('*')
          .eq('user_id', userId);
        if (error) throwAs(error);
        return (data as Record<string, unknown>[]).map((row): UserAchievement => ({
          userId:        row.user_id        as string,
          achievementId: row.achievement_id as string,
          unlockedAt:    row.unlocked_at    as string,
        }));
      } catch (err) {
        throwAs(err);
      }
    },

    /** The hour and the country some achievements need. Only the server reads it. */
    async setMyTimezone(timezone: string): Promise<void> {
      try {
        const { error } = await client.rpc('set_my_timezone', { p_timezone: timezone });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },
  },

  // ── Friends ────────────────────────────────────────────────────────────────

  /** Challenges between friends. */
  challenges: challengeApi(() => client),

  friends: {
    async getFriends(userId: string): Promise<FriendEntry[]> {
      try {
        const { data, error } = await client
          .from('friendships')
          .select('*, requester:profiles!friendships_requester_id_fkey(*), addressee:profiles!friendships_addressee_id_fkey(*)')
          .eq('status', 'accepted')
          .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
        if (error) throwAs(error);

        return (data as Record<string, unknown>[]).map((row): FriendEntry => {
          const friendship: Friendship = {
            id:          row.id           as string,
            requesterId: row.requester_id as string,
            addresseeId: row.addressee_id as string,
            status:      row.status       as Friendship['status'],
            createdAt:   row.created_at   as string,
            updatedAt:   row.updated_at   as string,
          };
          // The friend's profile is whichever side is NOT the current user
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
        const { data, error } = await client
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
        const { data, error } = await client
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
        const { data: profileRows, error: profileError } = await client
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

        const { error } = await client
          .from('friendships')
          .insert({ requester_id: requesterId, addressee_id: addresseeId });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    /** Shares this session's status with the user's friends. */
    publishPresence: (userId: string): PresencePublisher => publishPresence(client, userId),

    /** Follows a friend's status; returns a function that stops it. */
    watchPresence: (friendId: string, onStatus: (status: FriendOnlineStatus | null) => void): (() => void) =>
      watchPresence(client, friendId, onStatus),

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
      const channel = client
        .channel(`friendships:${userId}:${friendshipChannelSeq}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friendships', filter: `requester_id=eq.${userId}` }, handle)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friendships', filter: `addressee_id=eq.${userId}` }, handle)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'friendships', filter: `requester_id=eq.${userId}` }, handle)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'friendships', filter: `addressee_id=eq.${userId}` }, handle)
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'friendships' }, handle)
        .subscribe();
      return () => {
        void client.removeChannel(channel);
      };
    },

    async sendRequestById(requesterId: string, addresseeId: string): Promise<void> {
      try {
        const { error } = await client
          .from('friendships')
          .insert({ requester_id: requesterId, addressee_id: addresseeId });
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async acceptRequest(friendshipId: string): Promise<void> {
      try {
        const { error } = await client
          .from('friendships')
          .update({ status: 'accepted' })
          .eq('id', friendshipId);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async rejectRequest(friendshipId: string): Promise<void> {
      try {
        const { error } = await client
          .from('friendships')
          .delete()
          .eq('id', friendshipId);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    /** Withdraws a sent request. One accepted in the meantime is a friendship and stays. */
    async cancelRequest(friendshipId: string): Promise<void> {
      try {
        const { error } = await client.from('friendships').delete().eq('id', friendshipId).eq('status', 'pending');
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async removeFriend(friendshipId: string): Promise<void> {
      try {
        const { error } = await client
          .from('friendships')
          .delete()
          .eq('id', friendshipId);
        if (error) throwAs(error);
      } catch (err) {
        throwAs(err);
      }
    },

    async getSuggested(userId: string, limit = 5): Promise<UserProfile[]> {
      try {
        // Get IDs already in a friendship with this user
        const { data: existing } = await client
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

        const { data, error } = await client
          .from('profiles')
          .select('*')
          .order('rating', { ascending: false })
          .limit(limit + excludedIds.size); // over-fetch to filter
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
};
