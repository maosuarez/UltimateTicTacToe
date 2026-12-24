// Minimal remote-match shape used by apps/web's Supabase persistence.
// A trimmed mirror of apps/desktop/src/types/match.types.ts's RemoteMatch —
// only the fields apps/web currently writes/reads (local PvP + online match history).

export type MatchMode = 'online' | 'ai' | 'local';

export interface RemoteMatch {
  id: string;
  /** `ai` comes from the other apps: this one has no bots. */
  mode: MatchMode;
  playerXId: string | null;
  playerOId: string | null;
  playerXName: string;
  playerOName: string;
  result: 'x_wins' | 'o_wins' | 'draw' | 'abandoned';
  totalMoves: number;
  durationSeconds: number;
  /** Stored by the server for each side; 0 for an unrated match. */
  ratingChangeX: number;
  ratingChangeO: number;
  startedAt: string;
  endedAt: string;
  createdAt: string;
  /** Stored with the match; a casual match changes no rating. Missing in older rows: rated. */
  isRated?: boolean;
}

/** A match as a client saves it: the server decides the rating changes. */
export type NewRemoteMatch = Omit<RemoteMatch, 'ratingChangeX' | 'ratingChangeO' | 'isRated'>;

export interface RemoteMatchMove {
  id: number;
  matchId: string;
  moveNumber: number;
  player: 'x' | 'o';
  macroRow: number;
  macroCol: number;
  microRow: number;
  microCol: number;
  timestampMs: number;
}

export interface MatchFilter {
  mode?: RemoteMatch['mode'];
  result?: RemoteMatch['result'];
  fromDate?: string; // ISO 8601
  toDate?: string;   // ISO 8601
  limit?: number;
  offset?: number;
}
