import type { Player } from './game';
import type { TimeControl } from './timeControl';

// Domain types for server-authoritative online matches (Supabase RPCs:
// start_online_match, submit_online_move, resign_online_match,
// claim_online_timeout, get_active_match — see supabase/migrations and
// openspec/changes/authoritative-atomic-game-sessions).

/**
 * How a match concluded. 'grid_victory' covers both a won line and a full
 * board with no winner (a draw) — anything decided by the board itself, as
 * opposed to the three exogenous terminations.
 */
export type TerminationReason = 'grid_victory' | 'resignation' | 'timeout' | 'abandonment' | 'agent_failure';

/** One move as recorded in the server ledger (active_match_moves). */
export interface ActiveMatchMove {
  moveNumber: number;
  player: Player;
  sb: number;
  cell: number;
}

/** The full reconstructable state of an in-progress online match, as returned by get_active_match. */
export interface ActiveMatchSnapshot {
  id: string;
  playerXId: string;
  playerOId: string;
  playerXName: string;
  playerOName: string;
  currentTurn: Player;
  timeRemainingX: number;
  timeRemainingO: number;
  /** ISO timestamp — the server clock reference the client reconciles its countdown against. */
  lastTurnStartedAt: string;
  /** Seconds already spent in the current turn, by the server clock. timeRemainingX/O don't discount them. */
  turnElapsedSeconds: number;
  /** Seconds since the match started, by the server clock. Missing from servers that predate it. */
  elapsedSeconds?: number;
  timeControl: TimeControl;
  /** Stored when the match started; false means a casual match that leaves ratings unchanged. */
  isRated: boolean;
  moveCount: number;
  moves: ActiveMatchMove[];
}

/** Whether a match is rated, as sent between clients. Missing in older versions, which only know rated matches. */
export interface RatedWire {
  rated?: boolean;
}

/** The server dropped the move without effect: its number is not the next one. */
export interface IgnoredOnlineMove {
  ok: false;
  /** Moves the server has stored. */
  moveCount: number;
}

export interface StoredOnlineMove {
  ok: true;
  moveCount: number;
  nextTurn: Player;
  timeRemainingX: number;
  timeRemainingO: number;
  subWinner: Player | null;
  gameOver: boolean;
  winner: Player | 'draw' | null;
}

/** Result of a submit_online_move call. */
export type OnlineMoveResult = StoredOnlineMove | IgnoredOnlineMove;

/** Result of resign_online_match, claim_online_timeout or claim_online_abandonment. */
export interface MatchTerminationResult {
  ok: boolean;
  winner: Player;
  terminationReason: Extract<TerminationReason, 'resignation' | 'timeout' | 'abandonment'>;
  matchId: string;
}

/**
 * The exact strings the RPCs raise via `RAISE EXCEPTION '<CODE>'` (see
 * supabase/migrations/20260918000003_active_match_rpcs.sql) — the raised
 * message text *is* the code, surfaced as `SupabaseError.message`.
 */
export type OnlineRpcErrorCode =
  | 'INVALID_TURN'
  | 'STALE_MOVE'
  | 'MATCH_FINISHED'
  | 'TIME_EXPIRED'
  | 'TIME_NOT_EXPIRED'
  | 'NOT_A_PARTICIPANT'
  | 'ALREADY_ACTIVE'
  | 'OPPONENT_PRESENT'
  | 'INVALID_TIME_CONTROL'
  | 'INVALID_MATCH';
