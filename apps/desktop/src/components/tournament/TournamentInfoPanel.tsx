import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import type { TournamentMetricsView } from '@/hooks/useTournamentMetrics';
import { gamesPerMinute, summarizeAgents } from '@/utils/tournamentMetrics';
import { DeviceMetricsCard } from './DeviceMetricsCard';
import type { DeviceSeries } from './DeviceMetricsCard';

export interface TournamentInfoPanelProps {
  metrics: TournamentMetricsView;
  /** Devices to chart: this one for a local run, every publishing node online. */
  devices: readonly DeviceSeries[];
  agentName: (agentId: string) => string;
  onClose: () => void;
}

const ms = (v: number): string => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${v.toFixed(1)} ms`);

/** "View info": device CPU/RAM charts and engine metrics per agent. */
export const TournamentInfoPanel: FC<TournamentInfoPanelProps> = ({ metrics, devices, agentName, onClose }) => {
  const { t } = useTranslation();
  const agents = summarizeAgents(metrics.engine);
  const timedOut = agents.filter((a) => a.timedOutMoves > 0);
  const throughput = gamesPerMinute(metrics.engine, metrics.device.at(-1)?.sampledAt ?? Date.now());

  return (
    <section className="card metrics-panel" aria-label="Tournament info">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="t-h3">Performance</div>
        <button type="button" className="btn ghost sm" aria-label="Close info" onClick={onClose}>
          <Icon name="x" size={14} />
        </button>
      </div>

      <div className="t-cap muted">Devices (last 10 minutes, one sample every 2 s while games run)</div>
      {!metrics.deviceAvailable && (
        <div className="tournament-alert warn" role="status">
          <Icon name="flag" size={14} /> Device metrics are only available in the desktop application.
        </div>
      )}
      {metrics.deviceError !== null && <div className="t-cap muted">Sampling failed: {metrics.deviceError}</div>}
      {devices.length === 0 && metrics.deviceAvailable && <div className="t-cap muted">No device has sent samples yet.</div>}
      <div className="metrics-devices">
        {devices.map((d) => (
          <DeviceMetricsCard key={d.id} device={d} />
        ))}
      </div>

      <div className="t-cap muted">Engine on this device - {throughput.toFixed(1)} games per minute</div>
      {agents.length === 0 ? (
        <div className="t-cap muted">No game played on this device yet.</div>
      ) : (
        <table className="tournament-table" aria-label="Engine metrics per agent">
          <thead>
            <tr>
              <th>Agent</th>
              <th>Avg move</th>
              <th>Max move</th>
              <th>Avg game</th>
              <th>Games</th>
            </tr>
          </thead>
          <tbody>
            {agents.map((a) => (
              <tr key={a.agentId}>
                <td>{agentName(a.agentId)}</td>
                <td>{ms(a.avgMoveMs)}</td>
                <td>{ms(a.maxMoveMs)}</td>
                <td>{ms(a.avgGameMs)}</td>
                <td>{a.games}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {timedOut.length > 0 && (
        <div className="tournament-alert warn" role="status" data-testid="timed-out-moves">
          <Icon name="flag" size={14} /> {t('replayReproducible.timedOutMoves')}{' '}
          {timedOut.map((a) => `${agentName(a.agentId)} (${a.timedOutMoves})`).join(', ')}
        </div>
      )}
    </section>
  );
};
