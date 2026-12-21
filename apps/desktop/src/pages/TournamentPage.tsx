import { type FC, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { Icon, TabList, TabPanel } from '../components/ui';
import { OnlineTournamentDashboard } from '@/components/tournament/OnlineTournamentDashboard';
import { OnlineTournamentLobby } from '@/components/tournament/OnlineTournamentLobby';
import { TournamentDashboard } from '@/components/tournament/TournamentDashboard';
import { TournamentSetup } from '@/components/tournament/TournamentSetup';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useTournamentRun } from '@/hooks/useTournamentRun';
import { useTournamentSetup } from '@/hooks/useTournamentSetup';
import { useOnlineTournamentStore } from '@/stores/tournamentStore';
import '@/styles/tournament.css';

export interface TournamentPageProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
}

type PageTab = 'online' | 'local';

const TABS: ReadonlyArray<{ id: PageTab; labelKey: string }> = [
  { id: 'online', labelKey: 'tournament.modes.online' },
  { id: 'local', labelKey: 'tournament.modes.local' },
];

// Both the local run and any open online tournament live in module-level
// stores, so switching tabs here (or leaving and returning to this page)
// never interrupts them; the online runner is only stopped when the user
// explicitly leaves the tournament (OnlineTournamentDashboard's "Back to lobby").
// "Local Test Mode" shows the setup, or the live view / results of the local
// run while it is running or finished ("New tournament" returns to the setup).
export const TournamentPage: FC<TournamentPageProps> = ({ navigate, blueColor, redColor }) => {
  const { t } = useTranslation();
  const { session } = useCurrentUser();
  const { status: localStatus } = useTournamentRun();
  // Held here so the ticked models survive the setup screen unmounting while a run is in progress.
  const setup = useTournamentSetup();
  const onlineTournament = useOnlineTournamentStore((s) => s.tournament);
  const localFinishedOrRunning = localStatus === 'running' || localStatus === 'finished';

  const [tab, setTab] = useState<PageTab>(() => {
    if (onlineTournament !== null) return 'online';
    return localFinishedOrRunning ? 'local' : 'online';
  });

  // Follow a local run into Local Test Mode the moment it starts.
  useEffect(() => {
    if (localStatus === 'running') setTab('local');
  }, [localStatus]);

  return (
    <div className="fade-in tournament-page">
      <div className="row">
        <button className="btn ghost sm" onClick={() => navigate('home')}>
          <Icon name="arrow-l" size={14} /> {t('nav.home')}
        </button>
        <h1 className="t-h1">{t('nav.tournament')}</h1>
      </div>

      <TabList
        id="tournament"
        label={t('a11y.tournamentSections')}
        tabs={TABS.map(({ id, labelKey }) => ({ key: id, label: t(labelKey) }))}
        value={tab}
        onChange={setTab}
        className="row tournament-tabs"
        tabClassName={(on) => `btn sm${on ? ' active' : ''}`}
      />

      <TabPanel id="tournament" value={tab} style={{ display: 'contents' }}>
      {tab === 'online' &&
        (onlineTournament === null ? (
          <OnlineTournamentLobby currentUserId={session?.userId ?? null} />
        ) : (
          <OnlineTournamentDashboard blueColor={blueColor} redColor={redColor} />
        ))}
      {tab === 'local' &&
        (localFinishedOrRunning ? (
          <TournamentDashboard blueColor={blueColor} redColor={redColor} />
        ) : (
          <TournamentSetup setup={setup} onOpenBuilder={() => navigate('ai-builder')} />
        ))}
      </TabPanel>
    </div>
  );
};
