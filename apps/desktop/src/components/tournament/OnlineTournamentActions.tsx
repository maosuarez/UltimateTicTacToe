import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ONLINE_TOURNAMENT_LIMITS } from '@ultimate-tricki/types';
import type { OnlineTournament, OnlineTournamentParticipant } from '@ultimate-tricki/types';
import { Icon } from '@/components/ui';
import type { OnlineRunnerStatus } from '@/stores/tournamentStore';

export interface OnlineTournamentActionsProps {
  tournament: OnlineTournament;
  participantCount: number;
  myParticipant: OnlineTournamentParticipant | null;
  isHost: boolean;
  busy: boolean;
  gamesPlayed: number;
  totalGames: number;
  runnerStatus: OnlineRunnerStatus;
  onJoin: () => void;
  onStart: () => Promise<void>;
  onCancel: () => Promise<void>;
  onToggleInfo: () => void;
  infoOpen: boolean;
}

/** Enter / start / cancel actions, the series progress and the "View info" toggle. */
export const OnlineTournamentActions: FC<OnlineTournamentActionsProps> = ({
  tournament, participantCount, myParticipant, isHost, busy, gamesPlayed, totalGames, runnerStatus,
  onJoin, onStart, onCancel, onToggleInfo, infoOpen,
}) => {
  const { t } = useTranslation();
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const canStart = isHost && tournament.status === 'registering' && participantCount >= ONLINE_TOURNAMENT_LIMITS.minParticipants;
  const canCancel = isHost && (tournament.status === 'registering' || tournament.status === 'in_progress');

  const doCancel = async (): Promise<void> => {
    await onCancel();
    setConfirmingCancel(false);
  };

  return (
    <div className="row" style={{ flexWrap: 'wrap' }}>
      {tournament.status === 'registering' && myParticipant === null && (
        <button type="button" className="btn sm" onClick={onJoin}>
          <Icon name="plus" size={14} /> {t('tournament.actions.enterAgent')}
        </button>
      )}
      {tournament.status === 'registering' && !isHost && myParticipant !== null && (
        <span className="t-cap muted">{t('tournament.actions.waitingHost')}</span>
      )}
      {isHost && tournament.status === 'registering' && !canStart && (
        <span className="t-cap muted">{t('tournament.actions.needTwo')}</span>
      )}
      {canStart && (
        <button type="button" className="btn primary sm" disabled={busy} onClick={() => void onStart()}>
          {busy ? t('tournament.actions.starting') : t('tournament.actions.start')}
        </button>
      )}
      {canCancel && !confirmingCancel && (
        <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setConfirmingCancel(true)}>
          {t('tournament.actions.cancel')}
        </button>
      )}
      {canCancel && confirmingCancel && (
        <span className="row" style={{ gap: 6 }}>
          <span className="t-cap muted">{t('tournament.actions.cancelAsk')}</span>
          <button type="button" className="btn danger sm" disabled={busy} onClick={() => void doCancel()}>
            {t('tournament.actions.yesCancel')}
          </button>
          <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setConfirmingCancel(false)}>
            {t('common.no')}
          </button>
        </span>
      )}
      <button type="button" className="btn sm" aria-pressed={infoOpen} onClick={onToggleInfo}>
        {t('tournament.actions.viewInfo')}
      </button>
      <span className="t-cap muted">
        {t('tournament.actions.progress', { played: gamesPlayed, total: totalGames, perPairing: tournament.gamesPerPairing })}
        {tournament.status === 'in_progress' ? ` · ${t(`tournament.actions.runner.${runnerStatus}`)}` : ''}
      </span>
    </div>
  );
};
