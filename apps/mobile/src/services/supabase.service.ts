// supabase.service.ts — single entry-point for all Supabase access in
// apps/mobile. No other module in this app may import from
// @supabase/supabase-js directly (mirrors apps/web's rule, adapted from
// AGENTS.md's desktop rule that supabase.service.ts is the sole importer).
//
// Differences from apps/web/src/services/supabase.service.ts: React Native
// has no browser localStorage, so the standard Supabase + RN pattern is used
// — AsyncStorage as the auth session storage adapter, autoRefreshToken left
// on, and detectSessionInUrl off (there is no browser URL to inspect). Reads
// EXPO_PUBLIC_* env vars, Expo's equivalent of Next.js's NEXT_PUBLIC_* build-
// time inlining.
import { createClient, type SupabaseClient, type AuthChangeEvent, type Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import type { RemoteMatch, MatchFilter } from '../types/match.types';

export interface AuthSession {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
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
  hostElo: number;
  timeControl: string;
  status: 'waiting' | 'playing' | 'finished';
  createdAt: string;
  isPublic: boolean;
}

// ─── Client initialisation (singleton) ───────────────────────────────────────

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

/** Lazily creates the Supabase client. Throws only when actually used without config. */
function getClient(): SupabaseClient {
  if (client) return client;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Missing Supabase environment variables. Set EXPO_PUBLIC_SUPABASE_URL and ' +
        'EXPO_PUBLIC_SUPABASE_ANON_KEY in .env (see .env.example).'
    );
  }
  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return client;
}

/** Whether Supabase is configured in this environment (vs. falling back to local-only). */
export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

/** Generates a v4 UUID for client-created rows (crypto.randomUUID is not available in Hermes). */
export function newId(): string {
  return Crypto.randomUUID();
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
    startedAt: row.started_at as string,
    endedAt: row.ended_at as string,
    createdAt: row.created_at as string,
  };
}

function rowToRoomListing(row: Record<string, unknown>): RoomListing {
  return {
    id: row.id as string,
    code: row.code as string,
    hostName: row.host_name as string,
    hostElo: row.host_elo as number,
    timeControl: row.time_control as RoomListing['timeControl'],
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
  };
}

// ─── Service object ───────────────────────────────────────────────────────────

export const supabaseService = {
  auth: {
    async signUp(email: string, password: string, username: string): Promise<AuthSession> {
      try {
        const { data, error } = await getClient().auth.signUp({ email, password, options: { data: { username } } });
        if (error) throwAs(error);
        if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session returned after sign-up' });
        return sessionToAuthSession(data.session);
      } catch (err) {
        throwAs(err);
      }
    },

    async signIn(email: string, password: string): Promise<AuthSession> {
      try {
        const { data, error } = await getClient().auth.signInWithPassword({ email, password });
        if (error) throwAs(error);
        if (!data.session) throwAs({ code: 'NO_SESSION', message: 'No session returned after sign-in' });
        return sessionToAuthSession(data.session);
      } catch (err) {
        throwAs(err);
      }
    },

    async signOut(): Promise<void> {
      try {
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
  },

  matches: {
    async saveMatch(matchData: RemoteMatch): Promise<RemoteMatch> {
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

    async getUserMatches(userId: string, filters?: MatchFilter): Promise<RemoteMatch[]> {
      try {
        let query = getClient()
          .from('matches')
          .select('*')
          .or(`player_x_id.eq.${userId},player_o_id.eq.${userId}`)
          .order('created_at', { ascending: false });

        if (filters?.mode) query = query.eq('mode', filters.mode);
        if (filters?.result) query = query.eq('result', filters.result);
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
  },

  rooms: {
    async create(data: { code: string; hostName: string; hostElo: number; timeControl: string; isPublic?: boolean }): Promise<RoomListing> {
      try {
        const { data: row, error } = await getClient()
          .from('rooms')
          .insert({
            code: data.code,
            host_name: data.hostName,
            host_elo: data.hostElo,
            time_control: data.timeControl,
            status: 'waiting',
            is_public: data.isPublic ?? false,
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
  },
};
