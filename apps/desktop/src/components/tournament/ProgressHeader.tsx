import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { ProgressBar } from '@/components/ui';
import type { TournamentRunStatus } from '@/stores/tournamentStore';

export interface ProgressHeaderProps {
  status: TournamentRunStatus;
  completed: number;
  total: number;
  /** The run ended because it was cancelled. */
  cancelled?: boolean;
}

export const ProgressHeader: FC<ProgressHeaderProps> = ({ status, completed, total, cancelled = false }) => {
  const { t } = useTranslation();
  const finished = status === 'finished';
  const title = finished ? 'Tournament finished' : 'Tournament running';
  return (
    <div className="card tournament-progress">
      <div className="row">
        <span className="t-h3">{cancelled ? t('tournamentCancel.cancelledTitle') : title}</span>
        {cancelled ? (
          <span className="chip red">{t('tournamentCancel.cancelledChip')}</span>
        ) : (
          <span className={finished ? 'chip green' : 'chip blue'}>{finished ? 'Done' : 'Live'}</span>
        )}
        <div className="spacer" />
        <span className="t-mono" data-testid="progress-count">
          {completed} / {total || '?'} matches
        </span>
      </div>
      <ProgressBar value={completed} max={Math.max(total, 1)} height={8} />
    </div>
  );
};
