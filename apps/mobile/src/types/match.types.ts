// Mobile-local mirror of apps/web/src/types/match.types.ts — only the fields
// apps/mobile currently writes/reads (local PvP + online match history).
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

export interface MatchFilter {
  mode?: RemoteMatch['mode'];
  result?: RemoteMatch['result'];
  limit?: number;
  offset?: number;
}
