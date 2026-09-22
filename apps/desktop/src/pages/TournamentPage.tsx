import type { FC } from 'react';
import type { ScreenName } from '@ultimate-tricki/types';
import { Icon } from '../components/ui';
import { TournamentDashboard } from '@/components/tournament/TournamentDashboard';
import { TournamentSetup } from '@/components/tournament/TournamentSetup';
import { useTournamentRun } from '@/hooks/useTournamentRun';
import { useTournamentSetup } from '@/hooks/useTournamentSetup';
import '@/styles/tournament.css';

export interface TournamentPageProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
}

// The run lives in tournamentStore, so leaving this page mid-tournament and
// coming back shows the current state instead of starting over.
export const TournamentPage: FC<TournamentPageProps> = ({ navigate, blueColor, redColor }) => {
  const { status } = useTournamentRun();
  // Held here so the ticked models survive the setup screen unmounting while a run is in progress.
  const setup = useTournamentSetup();
  const showDashboard = status === 'running' || status === 'finished';

  return (
    <div className="fade-in tournament-page">
      <div className="row">
        <button className="btn ghost sm" onClick={() => navigate('home')}>
          <Icon name="arrow-l" size={14} /> Home
        </button>
        <div className="t-h1">Tournament</div>
      </div>
      {showDashboard ? <TournamentDashboard blueColor={blueColor} redColor={redColor} /> : <TournamentSetup setup={setup} />}
    </div>
  );
};
