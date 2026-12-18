// tournamentBus.service.ts — the realtime result bus of an online tournament:
// the Supabase Realtime broadcast channel `tournament:<id>` carrying
// `match:started`, `match:move`, `match:finished` (see
// openspec/changes/online-tournament-system, design.md Decision 4) and each
// node's periodic `metrics:sample` (openspec/changes/
// tournament-series-and-host-console, design.md Decision 4).
//
// The raw channel comes from supabaseService (the only module that may touch
// supabase-js); this module adds the typed contract: outgoing events are
// stamped with the tournament id and moves are spaced at least
// TOURNAMENT_LIMITS.minMoveGapMs apart (queued, never dropped, so spectators
// can rebuild the board move by move), metrics samples are sent at most every
// METRICS_SAMPLE_INTERVAL_MS (extra ones are dropped); incoming payloads are
// validated, and events of any other tournament or naming entries outside the
// roster are ignored.
//
// The bus is a broadcast of lightweight notifications. The durable record of
// a result is `report_tournament_match` (supabaseService.onlineTournaments).

import { METRICS_SAMPLE_INTERVAL_MS, TOURNAMENT_BUS_EVENTS, TOURNAMENT_LIMITS } from '@ultimate-tricki/types';
import type {
  OnlineTournamentPairing,
  Player,
  TournamentBusEvent,
  TournamentBusMatchFinished,
  TournamentBusMatchMove,
  TournamentBusMetricsSample,
} from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';
import { parseMoveLog, parseWinner } from '@/services/onlineTournamentMappers';

export interface TournamentBus {
  publishStarted(pairing: OnlineTournamentPairing): Promise<void>;
  /** Queued: resolves once this move was actually sent, at least minMoveGapMs after the previous one. */
  publishMove(move: Omit<TournamentBusMatchMove, 'tournamentId'>): Promise<void>;
  /** Waits for queued moves first, so `finished` never overtakes them. */
  publishFinished(result: Omit<TournamentBusMatchFinished, 'tournamentId'>): Promise<void>;
  /**
   * Sent right away (not behind queued moves). Resolves false without sending
   * when the previous sample went out less than METRICS_SAMPLE_INTERVAL_MS ago.
   */
  publishMetrics(sample: Omit<TournamentBusMetricsSample, 'tournamentId'>): Promise<boolean>;
  /** Idempotent. Pending moves are discarded. */
  close(): void;
}

type Row = Record<string, unknown>;

function asRow(v: unknown): Row | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Row) : null;
}

function asPlayer(v: unknown): Player | null {
  return v === 'X' || v === 'O' ? v : null;
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isMeasure = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

function parseMetrics(tournamentId: string, r: Row): TournamentBusEvent | null {
  const { participantId, cpuPercent, memUsedBytes, memTotalBytes, avgMoveMs, gamesPerMinute, sampledAt } = r;
  if (
    typeof participantId !== 'string' || !isMeasure(cpuPercent) || cpuPercent > 100 || !isMeasure(memUsedBytes) ||
    !isMeasure(memTotalBytes) || !isMeasure(avgMoveMs) || !isMeasure(gamesPerMinute) || !isMeasure(sampledAt)
  ) {
    return null;
  }
  return {
    type: 'metrics:sample',
    payload: { tournamentId, participantId, cpuPercent, memUsedBytes, memTotalBytes, avgMoveMs, gamesPerMinute, sampledAt },
  };
}

/** Validates one incoming broadcast. Null for malformed payloads or another tournament's events. */
export function parseBusEvent(tournamentId: string, event: string, raw: unknown): TournamentBusEvent | null {
  const r = asRow(raw);
  if (r === null || r.tournamentId !== tournamentId) return null;
  if (event === TOURNAMENT_BUS_EVENTS.metrics) return parseMetrics(tournamentId, r);
  if (typeof r.playerXId !== 'string' || typeof r.playerOId !== 'string' || !isCount(r.gameIndex)) return null;
  const pairing = { tournamentId, playerXId: r.playerXId, playerOId: r.playerOId, gameIndex: r.gameIndex };

  if (event === TOURNAMENT_BUS_EVENTS.started) return { type: 'match:started', payload: pairing };

  if (event === TOURNAMENT_BUS_EVENTS.move) {
    const player = asPlayer(r.player);
    const move = asRow(r.move);
    if (player === null || typeof r.moveNumber !== 'number' || move === null ||
        typeof move.sb !== 'number' || typeof move.cell !== 'number') {
      return null;
    }
    return { type: 'match:move', payload: { ...pairing, moveNumber: r.moveNumber, player, move: { sb: move.sb, cell: move.cell } } };
  }

  if (event === TOURNAMENT_BUS_EVENTS.finished) {
    const winner = parseWinner(r.winner);
    const moves = parseMoveLog(r.moves);
    if (winner === null || moves === null || typeof r.moveCount !== 'number') return null;
    if (!isCount(r.seed) || !isCount(r.budgetVersion) || typeof r.movesHash !== 'string') return null;
    return { type: 'match:finished', payload: { ...pairing, winner, moveCount: r.moveCount, moves, seed: r.seed, budgetVersion: r.budgetVersion, movesHash: r.movesHash } };
  }

  return null;
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** The entry ids an event names: both players of a game, or the publishing node. */
function entriesOf(event: TournamentBusEvent): string[] {
  return event.type === 'metrics:sample' ? [event.payload.participantId] : [event.payload.playerXId, event.payload.playerOId];
}

/**
 * Joins the bus of one tournament. `onEvent` receives every valid event,
 * including this node's own broadcasts (echoed back by the channel), so all
 * nodes render from the same stream. With `isKnownEntry`, events naming an
 * entry outside the roster are dropped.
 */
export function openTournamentBus(
  tournamentId: string,
  onEvent: (event: TournamentBusEvent) => void,
  isKnownEntry?: (participantId: string) => boolean,
): TournamentBus {
  const channel = supabaseService.onlineTournaments.openBroadcast(tournamentId, (event, payload) => {
    const parsed = parseBusEvent(tournamentId, event, payload);
    if (parsed === null) return;
    if (isKnownEntry !== undefined && !entriesOf(parsed).every(isKnownEntry)) return;
    onEvent(parsed);
  });

  let closed = false;
  let lastMoveAt = 0;
  let lastMetricsAt = Number.NEGATIVE_INFINITY;
  // Serialises every send so moves stay ordered and spaced.
  let queue: Promise<void> = Promise.resolve();

  const enqueue = (send: () => Promise<void>, spaced: boolean): Promise<void> => {
    const next = queue.then(async () => {
      if (closed) return;
      if (spaced) {
        const gap = lastMoveAt + TOURNAMENT_LIMITS.minMoveGapMs - Date.now();
        if (gap > 0) await wait(gap);
        if (closed) return;
        lastMoveAt = Date.now();
      }
      await send();
    });
    // A failed send must not wedge the queue for later events.
    queue = next.catch(() => undefined);
    return next;
  };

  return {
    publishStarted: (pairing) =>
      enqueue(() => channel.send(TOURNAMENT_BUS_EVENTS.started, { tournamentId, ...pairing }), false),
    publishMove: (move) =>
      enqueue(() => channel.send(TOURNAMENT_BUS_EVENTS.move, { tournamentId, ...move }), true),
    publishFinished: (result) =>
      enqueue(() => channel.send(TOURNAMENT_BUS_EVENTS.finished, { tournamentId, ...result }), false),
    publishMetrics: async (sample) => {
      const now = Date.now();
      if (closed || now - lastMetricsAt < METRICS_SAMPLE_INTERVAL_MS) return false;
      lastMetricsAt = now;
      await channel.send(TOURNAMENT_BUS_EVENTS.metrics, { tournamentId, ...sample });
      return true;
    },
    close: () => {
      if (closed) return;
      closed = true;
      channel.close();
    },
  };
}
