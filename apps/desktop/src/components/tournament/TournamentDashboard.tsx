import type { FC } from 'react';
import { Icon } from '@/components/ui';
import { useTournamentRun } from '@/hooks/useTournamentRun';
import { FastForwardPanel } from './FastForwardPanel';
import { MatchList } from './MatchList';
import { ProgressHeader } from './ProgressHeader';
import { ReplayBrowser } from './ReplayBrowser';
import { StandingsTable } from './StandingsTable';
import { UploadPanel } from './UploadPanel';

/** Live view while running; standings, upload and replays once finished. */
export const TournamentDashboard: FC<{ blueColor: string; redColor: string }> = ({ blueColor, redColor }) => {
  const run = useTournamentRun();
  const finished = run.status === 'finished';

  return (
    <div className="tournament-dash">
      <div className="row">
        <div style={{ flex: 1 }}>
          <ProgressHeader status={run.status} completed={run.completed} total={run.total} />
        </div>
        {finished && (
          <button className="btn" onClick={run.reset}>
            <Icon name="plus" size={14} /> New tournament
          </button>
        )}
      </div>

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
