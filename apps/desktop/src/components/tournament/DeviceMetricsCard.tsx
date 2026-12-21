import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '@/hooks/useFormat';
import { Sparkline } from '@/components/charts/Sparkline';
import type { MetricsPoint } from '@/utils/tournamentMetrics';

export interface DeviceSeries {
  id: string;
  label: string;
  points: readonly MetricsPoint[];
}

const memPercent = (p: MetricsPoint): number => (p.memTotalBytes > 0 ? (p.memUsedBytes / p.memTotalBytes) * 100 : 0);

/** CPU, RAM and engine throughput of one device over the last 10 minutes. */
export const DeviceMetricsCard: FC<{ device: DeviceSeries }> = ({ device }) => {
  const { t } = useTranslation();
  const format = useFormat();
  const last = device.points.at(-1);
  if (last === undefined) {
    return (
      <div className="metrics-device" data-testid={`device-${device.id}`}>
        <div className="model-name">{device.label}</div>
        <div className="t-cap muted">{t('tournament.device.noSamples')}</div>
      </div>
    );
  }
  return (
    <div className="metrics-device" data-testid={`device-${device.id}`}>
      <div className="model-name">{device.label}</div>
      <div className="metrics-grid">
        <span className="t-cap">{t('tournament.device.cpu', { value: format.percent(last.cpuPercent / 100) })}</span>
        <Sparkline label={t('tournament.device.cpuUsage', { device: device.label })} values={device.points.map((p) => p.cpuPercent)} min={0} max={100} />
        <span className="t-cap">
          {t('tournament.device.ram', { used: format.gigabytes(last.memUsedBytes), total: format.gigabytes(last.memTotalBytes) })}
        </span>
        <Sparkline label={t('tournament.device.memUsage', { device: device.label })} values={device.points.map(memPercent)} min={0} max={100} />
        <span className="t-cap">{t('tournament.device.move', { value: format.millis(last.avgMoveMs) })}</span>
        <Sparkline label={t('tournament.device.timePerMove', { device: device.label })} values={device.points.map((p) => p.avgMoveMs)} min={0} />
        <span className="t-cap">{t('tournament.device.gamesPerMin', { value: format.decimal(last.gamesPerMinute) })}</span>
        <Sparkline label={t('tournament.device.gamesPerMinute', { device: device.label })} values={device.points.map((p) => p.gamesPerMinute)} min={0} />
      </div>
    </div>
  );
};
