import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '@/hooks/useFormat';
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

/** "View info": device CPU/RAM charts and engine metrics per agent. */
export const TournamentInfoPanel: FC<TournamentInfoPanelProps> = ({ metrics, devices, agentName, onClose }) => {
  const { t } = useTranslation();
  const format = useFormat();
  const agents = summarizeAgents(metrics.engine);
  const timedOut = agents.filter((a) => a.timedOutMoves > 0);
  const throughput = gamesPerMinute(metrics.engine, metrics.device.at(-1)?.sampledAt ?? Date.now());

  return (
    <section className="card metrics-panel" aria-label={t('tournament.info.title')}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="t-h3">{t('tournament.info.performance')}</div>
        <button type="button" className="btn ghost sm" aria-label={t('tournament.info.close')} onClick={onClose}>
          <Icon name="x" size={14} />
        </button>
      </div>

      <div className="t-cap muted">{t('tournament.info.devices')}</div>
      {!metrics.deviceAvailable && (
        <div className="tournament-alert warn" role="status">
          <Icon name="flag" size={14} /> {t('tournament.info.onlyDesktop')}
        </div>
      )}
      {metrics.deviceError !== null && <div className="t-cap muted">{t('tournament.info.samplingFailed')}</div>}
      {devices.length === 0 && metrics.deviceAvailable && <div className="t-cap muted">{t('tournament.info.noSamples')}</div>}
      <div className="metrics-devices">
        {devices.map((d) => (
          <DeviceMetricsCard key={d.id} device={d} />
        ))}
      </div>

      <div className="t-cap muted">{t('tournament.info.engine', { rate: format.decimal(throughput) })}</div>
      {agents.length === 0 ? (
        <div className="t-cap muted">{t('tournament.info.noGames')}</div>
      ) : (
        <table className="tournament-table" aria-label={t('tournament.info.engineTable')}>
          <thead>
            <tr>
              <th>{t('tournament.info.agent')}</th>
              <th>{t('tournament.info.avgMove')}</th>
              <th>{t('tournament.info.maxMove')}</th>
              <th>{t('tournament.info.avgGame')}</th>
              <th>{t('tournament.info.games')}</th>
            </tr>
          </thead>
          <tbody>
            {agents.map((a) => (
              <tr key={a.agentId}>
                <td>{agentName(a.agentId)}</td>
                <td>{format.millis(a.avgMoveMs)}</td>
                <td>{format.millis(a.maxMoveMs)}</td>
                <td>{format.millis(a.avgGameMs)}</td>
                <td>{format.number(a.games)}</td>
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
