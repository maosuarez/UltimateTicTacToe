// tournamentMetrics.ts — pure helpers for the tournament "View info" panel
// (openspec/changes/tournament-series-and-host-console, design.md Decision 4):
// a bounded sample history (10 minutes at one sample every 2 s) and per-agent
// engine aggregates (time per move, game duration, games per minute).
// Everything here is immutable: each update returns a new value.

import type { TournamentBusMetricsSample } from '@ultimate-tricki/types';

/** 10 minutes of samples at METRICS_SAMPLE_INTERVAL_MS (2 s). */
export const METRICS_HISTORY_LENGTH = 300;

/** One point of a device's chart: CPU/RAM plus the engine throughput at that time. */
export type MetricsPoint = Omit<TournamentBusMetricsSample, 'tournamentId' | 'participantId'>;

/** Appends `item`, keeping only the newest `capacity` entries. */
export function pushBounded<T>(items: readonly T[], item: T, capacity: number = METRICS_HISTORY_LENGTH): T[] {
  const next = items.length >= capacity ? items.slice(items.length - capacity + 1) : [...items];
  next.push(item);
  return next;
}

export interface AgentEngineStats {
  agentId: string;
  moves: number;
  totalMoveMs: number;
  maxMoveMs: number;
  /** Moves cut by the engine's safety time limit. */
  timedOutMoves: number;
  games: number;
  totalGameMs: number;
}

export interface EngineMetrics {
  agents: Readonly<Record<string, AgentEngineStats>>;
  /** Games finished on this device. */
  gamesFinished: number;
  /** Epoch ms of the first recorded activity; the games-per-minute window starts here. */
  startedAt: number | null;
}

export const EMPTY_ENGINE_METRICS: EngineMetrics = { agents: {}, gamesFinished: 0, startedAt: null };

const emptyAgent = (agentId: string): AgentEngineStats => ({
  agentId, moves: 0, totalMoveMs: 0, maxMoveMs: 0, timedOutMoves: 0, games: 0, totalGameMs: 0,
});

/** Records the time `agentId` took to choose one move. Negative or non-finite times are ignored. */
export function recordMove(m: EngineMetrics, agentId: string, elapsedMs: number, now: number): EngineMetrics {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return m;
  const a = m.agents[agentId] ?? emptyAgent(agentId);
  return {
    ...m,
    startedAt: m.startedAt ?? now,
    agents: {
      ...m.agents,
      [agentId]: { ...a, moves: a.moves + 1, totalMoveMs: a.totalMoveMs + elapsedMs, maxMoveMs: Math.max(a.maxMoveMs, elapsedMs) },
    },
  };
}

/** Records how many moves of `agentId` the engine's safety time limit cut. */
export function recordTimedOutMoves(m: EngineMetrics, agentId: string, count: number): EngineMetrics {
  if (count <= 0) return m;
  const a = m.agents[agentId] ?? emptyAgent(agentId);
  return { ...m, agents: { ...m.agents, [agentId]: { ...a, timedOutMoves: a.timedOutMoves + count } } };
}

/** Records one finished game of `durationMs` between the two agents. */
export function recordGame(m: EngineMetrics, agentIds: readonly [string, string], durationMs: number, now: number): EngineMetrics {
  const duration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
  const agents = { ...m.agents };
  for (const id of new Set(agentIds)) {
    const a = agents[id] ?? emptyAgent(id);
    agents[id] = { ...a, games: a.games + 1, totalGameMs: a.totalGameMs + duration };
  }
  return { agents, gamesFinished: m.gamesFinished + 1, startedAt: m.startedAt ?? now - duration };
}

/** Games finished per minute since the first recorded activity; 0 before any. */
export function gamesPerMinute(m: EngineMetrics, now: number): number {
  if (m.startedAt === null || m.gamesFinished === 0) return 0;
  const minutes = (now - m.startedAt) / 60_000;
  return minutes > 0 ? m.gamesFinished / minutes : 0;
}

/** Average time per move over every agent; 0 before the first move. */
export function averageMoveMs(m: EngineMetrics): number {
  let moves = 0;
  let total = 0;
  for (const a of Object.values(m.agents)) {
    moves += a.moves;
    total += a.totalMoveMs;
  }
  return moves > 0 ? total / moves : 0;
}

export interface AgentEngineSummary {
  agentId: string;
  moves: number;
  games: number;
  avgMoveMs: number;
  maxMoveMs: number;
  timedOutMoves: number;
  avgGameMs: number;
}

/** Per-agent averages, slowest mover first. */
export function summarizeAgents(m: EngineMetrics): AgentEngineSummary[] {
  return Object.values(m.agents)
    .map((a) => ({
      agentId: a.agentId,
      moves: a.moves,
      games: a.games,
      avgMoveMs: a.moves > 0 ? a.totalMoveMs / a.moves : 0,
      maxMoveMs: a.maxMoveMs,
      timedOutMoves: a.timedOutMoves,
      avgGameMs: a.games > 0 ? a.totalGameMs / a.games : 0,
    }))
    .sort((a, b) => b.avgMoveMs - a.avgMoveMs || a.agentId.localeCompare(b.agentId));
}
