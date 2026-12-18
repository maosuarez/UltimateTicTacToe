// onlineTournamentMappers.ts — pure parsers from Supabase rows / RPC payloads
// (snake_case, see supabase/migrations/20260923000001_online_tournaments.sql
// and 20260924000001_tournament_series.sql)
// to the domain types in @ultimate-tricki/types. Every parser returns null on
// an unexpected shape; supabase.service.ts turns that into INVALID_RESPONSE.

import type {
  CommunityModel,
  GameVerificationStatus,
  OnlineMatchWinner,
  OnlineTournament,
  OnlineTournamentMatch,
  OnlineTournamentParticipant,
  OnlineTournamentStatus,
  ReportTournamentMatchResult,
} from '@ultimate-tricki/types';

type Row = Record<string, unknown>;

const STATUSES: readonly OnlineTournamentStatus[] = ['registering', 'in_progress', 'completed', 'cancelled'];
const WINNERS: readonly OnlineMatchWinner[] = ['X', 'O', 'draw'];

function asRow(json: unknown): Row | null {
  return json !== null && typeof json === 'object' && !Array.isArray(json) ? (json as Row) : null;
}

const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const optStr = (v: unknown): string | null | undefined => (v === null ? null : str(v) ? v : undefined);

/** The `tournament_participants(user_id)` embed: `[{ user_id }, ...]`. */
function entrantIds(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const ids = v.map((e) => asRow(e)?.user_id);
  return ids.every(str) ? ids : null;
}

/** `entrants` overrides the embed (RPC payloads carry no embed). */
export function parseOnlineTournament(json: unknown, entrants?: string[]): OnlineTournament | null {
  const r = asRow(json);
  if (r === null) return null;
  const status = STATUSES.find((s) => s === r.status);
  const ids = entrants ?? entrantIds(r.tournament_participants);
  const champion = optStr(r.champion_participant_id);
  const startedAt = optStr(r.started_at);
  const completedAt = optStr(r.completed_at);
  if (
    !str(r.id) || !str(r.title) || !str(r.host_id) || !num(r.max_participants) || typeof r.is_public !== 'boolean' ||
    !num(r.games_per_pairing) || !num(r.absence_timeout_minutes) ||
    status === undefined || ids === null || champion === undefined || !str(r.created_at) ||
    startedAt === undefined || completedAt === undefined
  ) {
    return null;
  }
  return {
    id: r.id, title: r.title, hostId: r.host_id, maxParticipants: r.max_participants, isPublic: r.is_public,
    gamesPerPairing: r.games_per_pairing, absenceTimeoutMinutes: r.absence_timeout_minutes, status, championParticipantId: champion, participantCount: ids.length, entrantUserIds: ids,
    createdAt: r.created_at, startedAt, completedAt,
  };
}

export function parseParticipant(json: unknown): OnlineTournamentParticipant | null {
  const r = asRow(json);
  const signer = asRow(r?.signed_by);
  if (
    r === null || signer === null || !str(signer.user_id) || !str(signer.display_name) ||
    !str(r.participant_id) || !str(r.tournament_id) || !str(r.user_id) || !str(r.model_hash) ||
    !str(r.model_name) || !num(r.wins) || !num(r.losses) || !num(r.draws) || !str(r.registered_at)
  ) {
    return null;
  }
  return {
    participantId: r.participant_id, tournamentId: r.tournament_id, userId: r.user_id,
    modelHash: r.model_hash, modelName: r.model_name,
    signedBy: { user_id: signer.user_id, display_name: signer.display_name },
    wins: r.wins, losses: r.losses, draws: r.draws, registeredAt: r.registered_at,
  };
}

function parseMove(json: unknown): { sb: number; cell: number } | null {
  const r = asRow(json);
  return r !== null && num(r.sb) && num(r.cell) ? { sb: r.sb, cell: r.cell } : null;
}

export function parseMoveLog(json: unknown): { sb: number; cell: number }[] | null {
  if (!Array.isArray(json)) return null;
  const moves = json.map(parseMove);
  return moves.every((m): m is { sb: number; cell: number } => m !== null) ? moves : null;
}

const VERIFICATION_STATUSES: readonly GameVerificationStatus[] = ['unverified', 'verified', 'unverifiable', 'disputed'];

export function parseVerificationStatus(v: unknown): GameVerificationStatus | null {
  return VERIFICATION_STATUSES.find((s) => s === v) ?? null;
}

export function parseWinner(v: unknown): OnlineMatchWinner | null {
  return WINNERS.find((w) => w === v) ?? null;
}

export function parseMatch(json: unknown): OnlineTournamentMatch | null {
  const r = asRow(json);
  if (r === null) return null;
  const winner = parseWinner(r.winner);
  const moveLog = parseMoveLog(r.move_log);
  const verificationStatus = parseVerificationStatus(r.verification_status);
  if (
    verificationStatus === null ||
    !str(r.match_id) || !str(r.tournament_id) || !str(r.player_x_id) || !str(r.player_o_id) || !num(r.game_index) ||
    winner === null ||
    !num(r.move_count) || moveLog === null || !str(r.reported_by) || !str(r.created_at)
  ) {
    return null;
  }
  return {
    matchId: r.match_id, tournamentId: r.tournament_id, playerXId: r.player_x_id, playerOId: r.player_o_id,
    gameIndex: r.game_index, winner, moveCount: r.move_count, moveLog, reportedBy: r.reported_by, createdAt: r.created_at,
    seed: num(r.seed) ? r.seed : null, budgetVersion: num(r.budget_version) ? r.budget_version : null,
    movesHash: str(r.moves_hash) ? r.moves_hash : null, verificationStatus,
    verifiedBy: str(r.verified_by) ? r.verified_by : null, verifiedAt: str(r.verified_at) ? r.verified_at : null,
  };
}

export function parseReportResult(json: unknown): ReportTournamentMatchResult | null {
  const r = asRow(json);
  const champion = optStr(r?.champion_participant_id);
  if (r === null || !str(r.match_id) || typeof r.duplicate !== 'boolean' || typeof r.completed !== 'boolean' || champion === undefined) {
    return null;
  }
  return { matchId: r.match_id, duplicate: r.duplicate, completed: r.completed, championParticipantId: champion };
}

/** `ai_models` row (without ir_json) + the creator's display name looked up separately. */
export function parseCommunityModel(json: unknown, creatorNames: ReadonlyMap<string, string>): CommunityModel | null {
  const r = asRow(json);
  if (r === null || !str(r.model_hash) || !str(r.name) || !str(r.creator_user_id) || !str(r.registered_at)) return null;
  if (r.status !== 'active' && r.status !== 'retired') return null;
  return {
    modelHash: r.model_hash, name: r.name, creatorUserId: r.creator_user_id,
    creatorName: creatorNames.get(r.creator_user_id) ?? null, registeredAt: r.registered_at,
    status: r.status, retiredReason: str(r.retired_reason) ? r.retired_reason : null,
  };
}

/** Maps every element or returns null if any one is malformed. */
export function parseAll<T>(json: unknown, parse: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(json)) return null;
  const out = json.map(parse);
  return out.every((x): x is T => x !== null) ? out : null;
}
