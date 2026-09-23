import type { FC } from 'react';
import { Sparkline } from '@/components/charts/Sparkline';
import type { MetricsPoint } from '@/utils/tournamentMetrics';

export interface DeviceSeries {
  id: string;
  label: string;
  points: readonly MetricsPoint[];
}

const gb = (bytes: number): string => (bytes / 1024 ** 3).toFixed(1);
const memPercent = (p: MetricsPoint): number => (p.memTotalBytes > 0 ? (p.memUsedBytes / p.memTotalBytes) * 100 : 0);

/** CPU, RAM and engine throughput of one device over the last 10 minutes. */
export const DeviceMetricsCard: FC<{ device: DeviceSeries }> = ({ device }) => {
  const last = device.points.at(-1);
  if (last === undefined) {
    return (
      <div className="metrics-device" data-testid={`device-${device.id}`}>
        <div className="model-name">{device.label}</div>
        <div className="t-cap muted">No samples yet.</div>
      </div>
    );
  }
  return (
    <div className="metrics-device" data-testid={`device-${device.id}`}>
      <div className="model-name">{device.label}</div>
      <div className="metrics-grid">
        <span className="t-cap">CPU {last.cpuPercent.toFixed(0)}%</span>
        <Sparkline label={`${device.label} CPU usage`} values={device.points.map((p) => p.cpuPercent)} min={0} max={100} />
        <span className="t-cap">
          RAM {gb(last.memUsedBytes)} / {gb(last.memTotalBytes)} GB
        </span>
        <Sparkline label={`${device.label} memory usage`} values={device.points.map(memPercent)} min={0} max={100} />
        <span className="t-cap">Move {last.avgMoveMs.toFixed(1)} ms avg</span>
        <Sparkline label={`${device.label} time per move`} values={device.points.map((p) => p.avgMoveMs)} min={0} />
        <span className="t-cap">{last.gamesPerMinute.toFixed(1)} games/min</span>
        <Sparkline label={`${device.label} games per minute`} values={device.points.map((p) => p.gamesPerMinute)} min={0} />
      </div>
    </div>
  );
};
