// metricsStore.ts — performance samples for the tournament "View info" panel
// (openspec/changes/tournament-series-and-host-console, design.md Decision 4).
// Only samples live here, so chart updates never re-render the tournament
// views.
//
// Engine timings arrive per move: `recordMove` accumulates them
// OUTSIDE the React state and they are copied into `engine` on the next
// `tick` (every METRICS_SAMPLE_INTERVAL_MS), on `recordGame` and on `flush`.
// Device samples come from the native `system_metrics` command (desktop only);
// other nodes' samples of an online tournament arrive through the result bus.
// Nothing is persisted.

import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { TournamentBusMetricsSample } from '@ultimate-tricki/types';
import { metricsService } from '@/services/native/metrics.service';
import {
  EMPTY_ENGINE_METRICS,
  averageMoveMs,
  gamesPerMinute,
  pushBounded,
  recordGame,
  recordMove,
  recordTimedOutMoves,
} from '@/utils/tournamentMetrics';
import type { EngineMetrics, MetricsPoint } from '@/utils/tournamentMetrics';

/** What the samples belong to: `local:<runId>` (one local run) or `online:<tournamentId>`. */
export type MetricsScope = `local:${string}` | `online:${string}`;

interface MetricsState {
  scope: MetricsScope | null;
  /** This device's samples, oldest first (bounded to 10 minutes). */
  device: MetricsPoint[];
  /** Online only: samples published by each participant's device (including this one), by participant id. */
  remote: Record<string, MetricsPoint[]>;
  /** Snapshot of this device's engine aggregates. */
  engine: EngineMetrics;
  /** False in the web build: device metrics cannot be sampled. */
  deviceAvailable: boolean;
  /** Last sampling failure, as a key the screen translates. */
  deviceError: ErrorKey | null;

  /** Starts a new scope; a no-op when `scope` is already current. */
  reset(scope: MetricsScope): void;
  /** Per move; never re-renders on its own. */
  recordMove(agentId: string, elapsedMs: number): void;
  /** Moves of a game cut by the safety time limit. */
  recordTimedOutMoves(agentId: string, count: number): void;
  recordGame(agentIds: readonly [string, string], durationMs: number): void;
  /** Copies the pending engine aggregates into state. */
  flush(): void;
  /** Samples the device and appends a point. Resolves with the point, or null when unavailable/failed. */
  tick(): Promise<MetricsPoint | null>;
  addRemoteSample(sample: TournamentBusMetricsSample): void;
}

const EMPTY = {
  device: [],
  remote: {},
  engine: EMPTY_ENGINE_METRICS,
  deviceError: null,
} satisfies Partial<MetricsState>;

export const useMetricsStore = create<MetricsState>()(
  devtools(
    (set, get) => {
      /** Engine aggregates ahead of `state.engine`. */
      let pending: EngineMetrics = EMPTY_ENGINE_METRICS;

      return {
        scope: null,
        // Known once a scope starts (reset/tick), not at import time.
        deviceAvailable: false,
        ...EMPTY,

        reset: (scope) => {
          if (get().scope === scope) return;
          pending = EMPTY_ENGINE_METRICS;
          set({ ...EMPTY, scope, deviceAvailable: metricsService.isAvailable() });
        },

        recordMove: (agentId, elapsedMs) => {
          pending = recordMove(pending, agentId, elapsedMs, Date.now());
        },

        recordTimedOutMoves: (agentId, count) => {
          pending = recordTimedOutMoves(pending, agentId, count);
        },

        recordGame: (agentIds, durationMs) => {
          pending = recordGame(pending, agentIds, durationMs, Date.now());
          set({ engine: pending });
        },

        flush: () => {
          if (get().engine !== pending) set({ engine: pending });
        },

        tick: async () => {
          const scope = get().scope;
          if (!metricsService.isAvailable()) {
            set({ deviceAvailable: false, engine: pending });
            return null;
          }
          try {
            const sample = await metricsService.sample();
            if (get().scope !== scope) return null;
            const now = Date.now();
            const point: MetricsPoint = {
              cpuPercent: sample.cpuPercent,
              memUsedBytes: sample.memUsedBytes,
              memTotalBytes: sample.memTotalBytes,
              avgMoveMs: averageMoveMs(pending),
              gamesPerMinute: gamesPerMinute(pending, now),
              sampledAt: sample.sampledAt,
            };
            set((s) => ({ device: pushBounded(s.device, point), engine: pending, deviceError: null }));
            return point;
          } catch (err) {
            set({ engine: pending, deviceError: errorKeyOf(err) });
            return null;
          }
        },

        addRemoteSample: (sample) => {
          if (get().scope !== `online:${sample.tournamentId}`) return;
          const { tournamentId: _t, participantId, ...point } = sample;
          set((s) => ({
            remote: { ...s.remote, [participantId]: pushBounded(s.remote[participantId] ?? [], point) },
          }));
        },
      };
    },
    { name: 'MetricsStore' },
  ),
);
