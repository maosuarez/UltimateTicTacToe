import { type FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useOnlineTournament } from '@/hooks/useOnlineTournament';
import { useTournamentMetrics } from '@/hooks/useTournamentMetrics';
import type { DeviceSeries } from './DeviceMetricsCard';
import { JoinTournamentPanel } from './JoinTournamentPanel';
import { LiveMatchSpectator } from './LiveMatchSpectator';
import { OnlineStandingsTable } from './OnlineStandingsTable';
import { OnlineTournamentActions } from './OnlineTournamentActions';
import { TournamentHostConsole } from './TournamentHostConsole';
import { TournamentInfoPanel } from './TournamentInfoPanel';

const STATUS_KEYS: Record<string, string> = {
  registering: 'tournament.dashboardStatus.registering',
  in_progress: 'tournament.dashboardStatus.in_progress',
  completed: 'tournament.dashboardStatus.completed',
  cancelled: 'tournament.dashboardStatus.cancelled',
};

export interface OnlineTournamentDashboardProps {
  blueColor: string;
  redColor: string;
}

/** Live view of the open online tournament: header/actions, standings, spectator board, host console and "View info". */
export const OnlineTournamentDashboard: FC<OnlineTournamentDashboardProps> = ({ blueColor, redColor }) => {
  const { t } = useTranslation();
  const {
    tournament, participants, matches, standings, runnerStatus, runnerError, actionError, busy, myUserId, isHost,
    myParticipant, totalGames, startTournament, cancelTournament, close, clearActionError,
  } = useOnlineTournament();
  const metrics = useTournamentMetrics('online');
  const [showJoin, setShowJoin] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  // Every device that published samples; this one too when its samples did not come back through the bus.
  const devices = useMemo<DeviceSeries[]>(() => {
    const out: DeviceSeries[] = participants
      .filter((p) => metrics.remote[p.participantId] !== undefined)
      .map((p) => ({ id: p.participantId, label: `${p.signedBy.display_name} (${p.modelName})`, points: metrics.remote[p.participantId] }));
    const mine = myParticipant?.participantId;
    if (metrics.device.length > 0 && (mine === undefined || metrics.remote[mine] === undefined)) {
      out.unshift({ id: 'local', label: t('tournament.device.thisDevice'), points: metrics.device });
    }
    return out;
  }, [participants, metrics.remote, metrics.device, myParticipant, t]);

  if (tournament === null || myUserId === null) return null;

  const champion = participants.find((p) => p.participantId === tournament.championParticipantId) ?? null;
  const agentName = (id: string): string => participants.find((p) => p.participantId === id)?.modelName ?? id;

  return (
    <div className="online-dash" data-testid="online-tournament-dashboard">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <div className="t-h2">{tournament.title}</div>
          <span className="t-cap muted">{t(STATUS_KEYS[tournament.status] ?? 'errors.generic')}</span>
        </div>
        <button type="button" className="btn ghost sm" onClick={close}>
          <Icon name="arrow-l" size={14} /> {t('tournament.dashboard.back')}
        </button>
      </div>

      {actionError !== null && (
        <div className="tournament-alert err" role="alert">
          <Icon name="x" size={14} /> {actionError}
          <button type="button" className="btn ghost sm" onClick={clearActionError}>
            {t('tournament.dashboard.dismiss')}
          </button>
        </div>
      )}
      {runnerError !== null && (
        <div className="tournament-alert warn" role="status">
          <Icon name="flag" size={14} /> {runnerError}
        </div>
      )}

      {tournament.status === 'completed' && champion !== null && (
        <div className="tournament-alert ok" role="status">
          <Icon name="trophy" size={14} /> {t('tournament.dashboard.champion', { model: champion.modelName, author: champion.signedBy.display_name })}
        </div>
      )}

      <OnlineTournamentActions
        tournament={tournament}
        participantCount={participants.length}
        myParticipant={myParticipant}
        isHost={isHost}
        busy={busy}
        gamesPlayed={matches.length}
        totalGames={totalGames}
        runnerStatus={runnerStatus}
        onJoin={() => setShowJoin(true)}
        onStart={startTournament}
        onCancel={cancelTournament}
        onToggleInfo={() => setShowInfo((v) => !v)}
        infoOpen={showInfo}
      />

      {showInfo && (
        <TournamentInfoPanel metrics={metrics} devices={devices} agentName={agentName} onClose={() => setShowInfo(false)} />
      )}

      <div className="tournament-live">
        <LiveMatchSpectator blueColor={blueColor} redColor={redColor} />
        <div className="tournament-side">
          <OnlineStandingsTable standings={standings} />
        </div>
      </div>

      <TournamentHostConsole />

      {showJoin && <JoinTournamentPanel tournamentId={tournament.id} currentUserId={myUserId} onClose={() => setShowJoin(false)} />}
    </div>
  );
};
