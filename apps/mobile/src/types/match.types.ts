// Minimal remote-match shape used by apps/web's Supabase persistence.
// A trimmed mirror of apps/desktop/src/types/match.types.ts's RemoteMatch —
// only the fields apps/web currently writes/reads (local PvP + online match history).

export interface RemoteMatch {
  id: string;
  mode: 'local' | 'online';
  playerXId: string | null;
  playerOId: string | null;
  playerXName: string;
  playerOName: string;
  result: 'x_wins' | 'o_wins' | 'draw' | 'abandoned';
  totalMoves: number;
  durationSeconds: number;
  startedAt: string;
  endedAt: string;
  createdAt: string;
}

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
