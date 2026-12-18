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

/**
 * Games per pairing of a round-robin of series (local and online): every
 * unordered pair of agents plays `gamesPerPairing` games, X alternating game
 * by game starting with the agent entered first.
 */
export const SERIES_LIMITS = {
  min: 10,
  default: 10,
  max: 100,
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
 * `invoke<AgentMove>('execute_ast_turn', { irJson, gameState, deadlineMs, seed })`.
 * Stateless single-turn evaluation used by the AI Laboratory's "Test Brain"
 * mini-match: no session is created, so nothing needs stopping. Rejects with a
 * string when the IR is malformed or invalid. Unsigned IR is accepted.
 */
export interface ExecuteAstTurnArgs {
  /** Serialized `IrModel`. */
  irJson: string;
  gameState: GameState;
  /** Safety limit in milliseconds; Rust defaults to 2000 and caps it above. The search stops on its node budget. */
  deadlineMs?: number;
  /** Seed of the game (53 bits): the same seed and position give the same move. Random when omitted. */
  seed?: number;
}

export interface TournamentModelInput {
  /** Caller-chosen, non-empty, unique within the tournament. Echoed in events and results. */
  id: string;
  /** Serialized `IrModel`. */
  irJson: string;
}

/**
 * `invoke<TournamentSummary>('run_local_tournament', { models, gamesPerPairing })`.
 * Resolves once every match is played and persisted, or cancelled; rejects with a string
 * (invalid/duplicate models, model count outside TOURNAMENT_LIMITS, series
 * length outside SERIES_LIMITS, DB error).
 */
export interface RunLocalTournamentArgs {
  models: TournamentModelInput[];
  /** SERIES_LIMITS.min..=max; Rust uses SERIES_LIMITS.default when omitted. */
  gamesPerPairing?: number;
}

/**
 * `invoke('cancel_local_tournament', { tournamentId })`, with the id of the
 * progress events. `run_local_tournament` then resolves with a `cancelled`
 * outcome. Rejects with a `CancelTournamentError`.
 */
export interface CancelLocalTournamentArgs {
  tournamentId: string;
}

/** `notRunning`: unknown id, or the tournament has already finished. */
export interface CancelTournamentError {
  kind: 'notRunning';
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
  /** Seed of the game; null in replays recorded before games had one. */
  seed: number | null;
  /** Version of the engine's budget and seeding rules; null in those same replays. */
  budgetVersion: number | null;
  /** The safety time limit cut some move, so playing it again may differ. */
  timedOut: boolean;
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
  /** 0-based index of this game within its series. */
  gameIndex: number;
  /** null while the match is running. */
  result: TournamentMatchResult | null;
  /** Time of every move of the match, in order, by side; null while it is running. */
  moveTimingsMs: { x: number[]; o: number[] } | null;
  /** Moves cut by the safety time limit, by side; null while it is running. */
  timedOutMoves: { x: number; o: number } | null;
  /** Matches finished so far (includes this one when `status` is 'ended'). */
  completed: number;
  total: number;
}

/**
 * Payload of `tournament-move`: the latest board of a running match. Emitted at
 * least TOURNAMENT_LIMITS.minMoveGapMs apart; boards replaced in the meantime are
 * skipped, so do not expect one event per move. Matches run on several workers, so
 * events of different matches interleave: filter by `matchId`. `board.history`
 * is always empty; use `moveNumber` and `move`.
 */
export interface TournamentMoveEvent {
  tournamentId: string;
  matchId: string;
  /** 0-based index of this game within its series. */
  gameIndex: number;
  /** 1-based index of this move within the match. */
  moveNumber: number;
  player: Player;
  move: { sb: number; cell: number };
  /** Full board after the move. */
  board: GameState;
  /** Time the moving agent took to choose this move. */
  elapsedMs?: number;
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
  /** 0-based index of this game within its series. */
  gameIndex: number;
  result: TournamentMatchResult;
}

/** Return value of `run_local_tournament`. */
export interface TournamentSummary {
  tournamentId: string;
  /** When `cancelled`, `standings` and `matches` only cover the completed matches. */
  outcome: 'completed' | 'cancelled';
  /** Length of every series. */
  gamesPerPairing: number;
  /** Scheduled matches: gamesPerPairing * n * (n - 1) / 2. */
  totalMatches: number;
  /** In the order the models were given. */
  standings: TournamentModelStanding[];
  /** In schedule order. */
  matches: TournamentMatchSummary[];
}

// ─── Online tournaments ──────────────────────────────────────────────────────
// Wire types for supabase/migrations/20260923000001_online_tournaments.sql and
// 20260924000001_tournament_series.sql (create/join/start_online_tournament,
// report_tournament_match) and the Supabase Realtime result bus. See
// openspec/changes/online-tournament-system and
// openspec/changes/tournament-series-and-host-console. The cloud never plays a
// match: every game is evaluated on a participant device and reported when
// finished.

export const ONLINE_TOURNAMENT_LIMITS = {
  minParticipants: 2,
  maxParticipants: 16,
  titleMaxLength: 80,
  /** Minutes of owner inactivity before the host may run that owner's games. */
  absenceTimeoutMinutes: { min: 1, default: 5, max: 1440 },
} as const;

export type OnlineTournamentStatus = 'registering' | 'in_progress' | 'completed' | 'cancelled';

export interface OnlineTournament {
  id: string;
  title: string;
  hostId: string;
  maxParticipants: number;
  isPublic: boolean;
  /** Series length, SERIES_LIMITS.min..=max, fixed at creation. */
  gamesPerPairing: number;
  /** ONLINE_TOURNAMENT_LIMITS.absenceTimeoutMinutes range, fixed at creation. */
  absenceTimeoutMinutes: number;
  status: OnlineTournamentStatus;
  /** Set when the last pairing is reported. */
  championParticipantId: string | null;
  /** Entries registered so far. */
  participantCount: number;
  /** User ids of the entrants (at most 16), e.g. to tell whether the caller already entered. */
  entrantUserIds: string[];
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

/** A signed entry: at most one per user per tournament ("1 agent per person"). */
export interface OnlineTournamentParticipant {
  /** Tournament-scoped id of this entry; pairings and reports refer to it. */
  participantId: string;
  tournamentId: string;
  userId: string;
  /** Registered model hash; the server checked `userId` registered it. */
  modelHash: string;
  modelName: string;
  /** `signed_by` of the registered IR (always the entrant). */
  signedBy: IrSignedBy;
  wins: number;
  losses: number;
  draws: number;
  registeredAt: string;
}

export interface CreateOnlineTournamentInput {
  title: string;
  /** ONLINE_TOURNAMENT_LIMITS.minParticipants..=maxParticipants. */
  maxParticipants: number;
  isPublic: boolean;
  /** The host's own registered model to enter right away; null to only create the room. */
  modelHash: string | null;
  /** SERIES_LIMITS.min..=max. */
  gamesPerPairing: number;
  /** ONLINE_TOURNAMENT_LIMITS.absenceTimeoutMinutes range. */
  absenceTimeoutMinutes: number;
}

export interface CreateOnlineTournamentResult {
  tournament: OnlineTournament;
  participant: OnlineTournamentParticipant | null;
}

export type OnlineMatchWinner = Player | 'draw';

/**
 * Semantics of the engine's per-move node budget. Mirrors Rust
 * `custom_model::BUDGET_VERSION` (checked by the IPC contract tests): only games
 * played with the same version can be replayed move by move.
 */
export const BUDGET_VERSION = 1;

/**
 * Whether another participant's device confirmed a reported game
 * (supabase/migrations/20261218000002_tournament_verification.sql):
 * - `unverified`: nobody replayed it yet; counts once the absence timeout has passed.
 * - `verified`: a replay gave the same game.
 * - `unverifiable`: a move was cut by the safety time limit, so a replay may differ. Counts.
 * - `disputed`: a replay gave another game. Does not count until a third replay settles it.
 */
export type GameVerificationStatus = 'unverified' | 'verified' | 'unverifiable' | 'disputed';

/**
 * One game of the round-robin of series: every unordered pair of entries plays
 * `gamesPerPairing` games, X alternating by `gameIndex` (the entry registered
 * first is X at even indices).
 */
export interface OnlineTournamentPairing {
  playerXId: string;
  playerOId: string;
  /** 0-based index within the series, 0..gamesPerPairing-1. */
  gameIndex: number;
}

/** A reported match, as stored by `report_tournament_match`. */
export interface OnlineTournamentMatch extends OnlineTournamentPairing {
  matchId: string;
  tournamentId: string;
  winner: OnlineMatchWinner;
  moveCount: number;
  moveLog: { sb: number; cell: number }[];
  reportedBy: string;
  createdAt: string;
  /** Null in games reported before verification existed; those cannot be replayed. */
  seed: number | null;
  budgetVersion: number | null;
  /** `hashMoves` (game-core) of the recorded result. */
  movesHash: string | null;
  verificationStatus: GameVerificationStatus;
  /** Account whose replay set the current status. */
  verifiedBy: string | null;
  verifiedAt: string | null;
}

export interface ReportTournamentMatchInput extends OnlineTournamentPairing {
  tournamentId: string;
  /** Hashes of the models actually played; must equal the registered entries. */
  modelXHash: string;
  modelOHash: string;
  winner: OnlineMatchWinner;
  /** 0..=81 moves, X first (0 when X forfeited its first move). */
  moveLog: { sb: number; cell: number }[];
  /** Derived from the game's identity; the server rejects any other. */
  seed: number;
  budgetVersion: number;
  movesHash: string;
  /** True when the safety time limit cut a move: the game cannot be verified. */
  timedOut: boolean;
}

/** The outcome of replaying a reported game on this device (`submit_game_verification`). */
export interface SubmitGameVerificationInput {
  matchId: string;
  winner: OnlineMatchWinner;
  moveLog: { sb: number; cell: number }[];
  budgetVersion: number;
}

export interface ReportTournamentMatchResult {
  matchId: string;
  /** True when this game had already been reported with the same outcome. */
  duplicate: boolean;
  /** True once every game of every series is reported. */
  completed: boolean;
  championParticipantId: string | null;
}

/** `error.message` values the online tournament RPCs raise (the message text is the code). */
export type OnlineTournamentErrorCode =
  | 'NOT_AUTHENTICATED'
  | 'INVALID_TOURNAMENT'
  | 'TOURNAMENT_NOT_FOUND'
  | 'TOURNAMENT_NOT_OPEN'
  | 'TOURNAMENT_FULL'
  | 'DUPLICATE_PARTICIPANT'
  | 'UNREGISTERED_MODEL'
  | 'MODEL_NOT_OWNED'
  | 'MODEL_RETIRED'
  | 'NOT_HOST'
  | 'NOT_ENOUGH_PARTICIPANTS'
  | 'TOURNAMENT_NOT_IN_PROGRESS'
  | 'INVALID_PAIRING'
  | 'SIGNATURE_MISMATCH'
  | 'NOT_AUTHORIZED_REPORTER'
  | 'INVALID_REPORT'
  | 'MATCH_ALREADY_REPORTED'
  | 'TOURNAMENT_FINISHED'
  | 'MATCH_NOT_FOUND'
  | 'NOT_AUTHORIZED_VERIFIER';

// ─── Realtime result bus (`tournament:<id>` broadcast channel) ───────────────

export const TOURNAMENT_BUS_EVENTS = {
  started: 'match:started',
  move: 'match:move',
  finished: 'match:finished',
  metrics: 'metrics:sample',
} as const;

/** Minimum spacing of one node's `metrics:sample` broadcasts (and the sampling period). */
export const METRICS_SAMPLE_INTERVAL_MS = 2_000;

export type TournamentBusEventName = (typeof TOURNAMENT_BUS_EVENTS)[keyof typeof TOURNAMENT_BUS_EVENTS];

export interface TournamentBusMatchStarted extends OnlineTournamentPairing {
  tournamentId: string;
}

/** Throttled to TOURNAMENT_LIMITS.minMoveGapMs by the publishing node. */
export interface TournamentBusMatchMove extends OnlineTournamentPairing {
  tournamentId: string;
  /** 1-based. */
  moveNumber: number;
  player: Player;
  move: { sb: number; cell: number };
}

export interface TournamentBusMatchFinished extends OnlineTournamentPairing {
  tournamentId: string;
  winner: OnlineMatchWinner;
  moveCount: number;
  /** Full move log, X first; spectators rebuild the final board from it. */
  moves: { sb: number; cell: number }[];
  seed: number;
  budgetVersion: number;
  movesHash: string;
}

/** One node's periodic device and engine sample. Never persisted. */
export interface TournamentBusMetricsSample {
  tournamentId: string;
  /** The publishing node's entry. */
  participantId: string;
  cpuPercent: number;
  memUsedBytes: number;
  memTotalBytes: number;
  /** Average time per move of the games this node played, 0 before its first move. */
  avgMoveMs: number;
  gamesPerMinute: number;
  /** Epoch milliseconds. */
  sampledAt: number;
}

export type TournamentBusEvent =
  | { type: 'match:started'; payload: TournamentBusMatchStarted }
  | { type: 'match:move'; payload: TournamentBusMatchMove }
  | { type: 'match:finished'; payload: TournamentBusMatchFinished }
  | { type: 'metrics:sample'; payload: TournamentBusMetricsSample };

// ─── Device metrics (`system_metrics` command) ──────────────────────────────

/** `invoke<DeviceMetricsSample>('system_metrics')`: this device's CPU and memory now. Desktop only. */
export interface DeviceMetricsSample {
  /** Total CPU usage across cores, 0..=100. */
  cpuPercent: number;
  memUsedBytes: number;
  memTotalBytes: number;
  /** Epoch milliseconds. */
  sampledAt: number;
}
