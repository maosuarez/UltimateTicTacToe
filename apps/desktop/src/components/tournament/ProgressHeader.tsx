import type { FC } from 'react';
import { ProgressBar } from '@/components/ui';
import type { TournamentRunStatus } from '@/stores/tournamentStore';

export interface ProgressHeaderProps {
  status: TournamentRunStatus;
  completed: number;
  total: number;
}

export const ProgressHeader: FC<ProgressHeaderProps> = ({ status, completed, total }) => (
  <div className="card tournament-progress">
    <div className="row">
      <span className="t-h3">{status === 'finished' ? 'Tournament finished' : 'Tournament running'}</span>
      <span className={status === 'finished' ? 'chip green' : 'chip blue'}>{status === 'finished' ? 'Done' : 'Live'}</span>
      <div className="spacer" />
      <span className="t-mono" data-testid="progress-count">
        {completed} / {total || '?'} matches
      </span>
    </div>
    <ProgressBar value={completed} max={Math.max(total, 1)} height={8} />
  </div>
);
