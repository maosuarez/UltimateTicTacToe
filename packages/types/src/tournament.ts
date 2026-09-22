// Wire types for the local tournament engine and custom-model sessions.
// Mirrors apps/desktop/src-tauri/src/game/tournament.rs and src/db.rs (Rust
// serde `camelCase`), plus `start_custom_model_session` in agents/commands.rs
// — keep in sync. See openspec/changes/ai-engineer-mvp (design.md, Decisions
// 3-5).
//
// Tauri exposes Rust command arguments to JS in camelCase.

import type { GameState, Player } from './game';
import type { IrSignedBy } from './ir';

/** Bounds enforced by `run_local_tournament`; the UI must respect them too. */
export const TOURNAMENT_LIMITS = {
  minModels: 2,
  maxModels: 20,
  /** Minimum spacing between consecutive `tournament-move` events. */
  minMoveGapMs: 16,
} as const;

/** Tauri event names emitted by Rust while a tournament runs. */
export const TOURNAMENT_EVENTS = {
  progress: 'tournament-progress',
  move: 'tournament-move',
} as const;

// ─── Commands ────────────────────────────────────────────────────────────────

/**
 * `invoke<string>('start_custom_model_session', { irJson })` -> session id.
 * The session id is used with the existing `request_move` and
 * `stop_agent_session` commands (see agentService). Unsigned IR is accepted.
 */
export interface StartCustomModelSessionArgs {
  /** Serialized `IrModel`. */
  irJson: string;
}

/**
 * `invoke<AgentMove>('execute_ast_turn', { irJson, gameState, deadlineMs })`.
 * Stateless single-turn evaluation used by the AI Laboratory's "Test Brain"
 * mini-match: no session is created, so nothing needs stopping. Rejects with a
 * string when the IR is malformed or invalid. Unsigned IR is accepted.
 */
export interface ExecuteAstTurnArgs {
  /** Serialized `IrModel`. */
  irJson: string;
  gameState: GameState;
  /** Soft budget in milliseconds; Rust defaults to 2000 and caps it above. */
  deadlineMs?: number;
}

export interface TournamentModelInput {
  /** Caller-chosen, non-empty, unique within the tournament. Echoed in events and results. */
  id: string;
  /** Serialized `IrModel`. */
  irJson: string;
}

/**
 * `invoke<TournamentSummary>('run_local_tournament', { models })`.
 * Resolves once every match is played and persisted; rejects with a string
 * (invalid/duplicate models, model count outside TOURNAMENT_LIMITS, DB error).
 */
export interface RunLocalTournamentArgs {
  models: TournamentModelInput[];
}

/** `invoke<TournamentMatchReplay>('get_match_replay', { matchId })`; rejects with a string if unknown. */
export interface GetMatchReplayArgs {
  matchId: string;
}

// ─── Replay (SQLite `tournament_match_replays`) ──────────────────────────────

export type TournamentMatchResult = 'x_wins' | 'o_wins' | 'draw';

export interface TournamentReplayMove {
  sb: number;
  cell: number;
  player: Player;
}

export interface TournamentMatchReplay {
  id: string;
  tournamentId: string;
  /** The model that moved first (X). */
  modelXId: string;
  modelOId: string;
  result: TournamentMatchResult;
  /** Full move log, in play order (X first, players alternate). */
  moves: TournamentReplayMove[];
}

// ─── Events ──────────────────────────────────────────────────────────────────

export type TournamentMatchStatus = 'started' | 'ended';

/** Payload of `tournament-progress`. Emitted when a match starts and when it ends. */
export interface TournamentProgressEvent {
  tournamentId: string;
  matchId: string;
  status: TournamentMatchStatus;
  modelXId: string;
  modelOId: string;
  /** null while the match is running. */
  result: TournamentMatchResult | null;
  /** Matches finished so far (includes this one when `status` is 'ended'). */
  completed: number;
  total: number;
}

/**
 * Payload of `tournament-move`. Emitted after every move, at least
 * TOURNAMENT_LIMITS.minMoveGapMs apart. Matches run on several workers, so
 * events of different matches interleave: filter by `matchId`. `board.history`
 * is always empty; use `moveNumber` and `move`.
 */
export interface TournamentMoveEvent {
  tournamentId: string;
  matchId: string;
  /** 1-based index of this move within the match. */
  moveNumber: number;
  player: Player;
  move: { sb: number; cell: number };
  /** Full board after the move. */
  board: GameState;
}

// ─── Result ──────────────────────────────────────────────────────────────────

export interface TournamentModelStanding {
  modelId: string;
  /** `IrModel.name`. */
  name: string;
  /** Authorship carried by the model IR; null for unsigned models. */
  signedBy: IrSignedBy | null;
  wins: number;
  losses: number;
  draws: number;
}

export interface TournamentMatchSummary {
  matchId: string;
  modelXId: string;
  modelOId: string;
  result: TournamentMatchResult;
}

/** Return value of `run_local_tournament`. */
export interface TournamentSummary {
  tournamentId: string;
  /** n * (n - 1): every ordered pair of models plays once. */
  totalMatches: number;
  /** In the order the models were given. */
  standings: TournamentModelStanding[];
  /** In schedule order. */
  matches: TournamentMatchSummary[];
}
