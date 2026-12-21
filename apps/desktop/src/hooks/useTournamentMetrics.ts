// useTournamentMetrics.ts — drives device/engine sampling for the tournament
// "View info" panel (openspec/changes/tournament-series-and-host-console,
// design.md Decision 4). Mount it in the view of a run: while that run is
// active on this device it samples every METRICS_SAMPLE_INTERVAL_MS and, for
// an online tournament, publishes each sample on the result bus. Sampling
// stops when the run ends or the view unmounts. Samples of other devices are
// collected by the online store from the bus, whether or not this node plays.

import type { ErrorKey } from '@/utils/errorMessage';
import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { METRICS_SAMPLE_INTERVAL_MS } from '@ultimate-tricki/types';
import { useMetricsStore } from '@/stores/metricsStore';
import { useOnlineTournamentStore, useTournamentStore } from '@/stores/tournamentStore';
import type { EngineMetrics, MetricsPoint } from '@/utils/tournamentMetrics';

export type TournamentMetricsKind = 'local' | 'online';

export interface TournamentMetricsView {
  /** This device's samples. */
  device: MetricsPoint[];
  /** Online: samples of every publishing device, by participant id. */
  remote: Record<string, MetricsPoint[]>;
  engine: EngineMetrics;
  deviceAvailable: boolean;
  deviceError: ErrorKey | null;
}

export function useTournamentMetrics(kind: TournamentMetricsKind): TournamentMetricsView {
  const localActive = useTournamentStore((s) => s.status === 'running');
  const onlineActive = useOnlineTournamentStore((s) => s.runnerStatus === 'running');
  const active = kind === 'local' ? localActive : onlineActive;

  useEffect(() => {
    const metrics = useMetricsStore.getState();
    if (!active) {
      metrics.flush();
      return;
    }
    let stopped = false;
    const sample = async (): Promise<void> => {
      const point = await useMetricsStore.getState().tick();
      if (!stopped && point !== null && kind === 'online') useOnlineTournamentStore.getState().publishMetrics(point);
    };
    void sample();
    const timer = setInterval(() => void sample(), METRICS_SAMPLE_INTERVAL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
      useMetricsStore.getState().flush();
    };
  }, [active, kind]);

  return useMetricsStore(
    useShallow((s) => ({
      device: s.device,
      remote: s.remote,
      engine: s.engine,
      deviceAvailable: s.deviceAvailable,
      deviceError: s.deviceError,
    })),
  );
}
