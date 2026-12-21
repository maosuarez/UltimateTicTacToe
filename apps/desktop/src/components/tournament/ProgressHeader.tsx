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
  const title = t(finished ? 'tournament.progress.finishedTitle' : 'tournament.progress.runningTitle');
  return (
    <div className="card tournament-progress">
      <div className="row">
        <span className="t-h3">{cancelled ? t('tournamentCancel.cancelledTitle') : title}</span>
        {cancelled ? (
          <span className="chip red">{t('tournamentCancel.cancelledChip')}</span>
        ) : (
          <span className={finished ? 'chip green' : 'chip blue'}>{finished ? t('tournament.progress.done') : t('tournament.progress.live')}</span>
        )}
        <div className="spacer" />
        <span className="t-mono" data-testid="progress-count">
          {t('tournament.progress.matches', { done: completed, total: total || '?' })}
        </span>
      </div>
      <ProgressBar value={completed} max={Math.max(total, 1)} height={8} />
    </div>
  );
};
