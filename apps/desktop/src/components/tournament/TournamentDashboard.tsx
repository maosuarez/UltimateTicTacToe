import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useTournamentMetrics } from '@/hooks/useTournamentMetrics';
import { useTournamentRun } from '@/hooks/useTournamentRun';
import { CancelTournamentButton } from './CancelTournamentButton';
import { FastForwardPanel } from './FastForwardPanel';
import { MatchList } from './MatchList';
import { ProgressHeader } from './ProgressHeader';
import { ReplayBrowser } from './ReplayBrowser';
import { StandingsTable } from './StandingsTable';
import { TournamentInfoPanel } from './TournamentInfoPanel';
import { UploadPanel } from './UploadPanel';

/** Live view while running; standings, upload and replays once finished. "View info" shows performance. */
export const TournamentDashboard: FC<{ blueColor: string; redColor: string }> = ({ blueColor, redColor }) => {
  const { t } = useTranslation();
  const run = useTournamentRun();
  const metrics = useTournamentMetrics('local');
  const [showInfo, setShowInfo] = useState(false);
  const finished = run.status === 'finished';

  return (
    <div className="tournament-dash">
      <div className="row">
        <div style={{ flex: 1 }}>
          <ProgressHeader
            status={run.status}
            completed={run.completed}
            total={run.total}
            cancelled={run.summary?.outcome === 'cancelled'}
          />
        </div>
        <button className="btn" aria-pressed={showInfo} onClick={() => setShowInfo((v) => !v)}>
          {t('tournament.actions.viewInfo')}
        </button>
        {run.status === 'running' && <CancelTournamentButton cancelling={run.cancelling} onCancel={run.cancel} />}
        {finished && (
          <button className="btn" onClick={run.reset}>
            <Icon name="plus" size={14} /> {t('tournament.dashboard.newTournament')}
          </button>
        )}
      </div>

      {showInfo && (
        <TournamentInfoPanel
          metrics={metrics}
          devices={[{ id: 'local', label: t('tournament.device.thisDevice'), points: metrics.device }]}
          agentName={(id) => run.labels[id] ?? id}
          onClose={() => setShowInfo(false)}
        />
      )}

      {finished && run.summary !== null && <UploadPanel summary={run.summary} />}

      {finished ? (
        <>
          <StandingsTable standings={run.standings} labels={run.labels} />
          <ReplayBrowser matches={run.matches} labels={run.labels} blueColor={blueColor} redColor={redColor} />
        </>
      ) : (
        <div className="tournament-live">
          <FastForwardPanel blueColor={blueColor} redColor={redColor} />
          <div className="tournament-side">
            <StandingsTable standings={run.standings} labels={run.labels} />
            <MatchList
              matches={run.matches}
              labels={run.labels}
              followedMatchId={run.followedMatchId}
              onFollow={run.followMatch}
            />
          </div>
        </div>
      )}
    </div>
  );
};
