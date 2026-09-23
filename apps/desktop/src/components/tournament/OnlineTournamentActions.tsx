import { type FC, useState } from 'react';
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
          <Icon name="plus" size={14} /> Enter an agent
        </button>
      )}
      {tournament.status === 'registering' && !isHost && myParticipant !== null && (
        <span className="t-cap muted">Waiting for the host to start the tournament. Keep this screen open: your matches run here.</span>
      )}
      {isHost && tournament.status === 'registering' && !canStart && (
        <span className="t-cap muted">You can start once at least 2 agents have entered.</span>
      )}
      {canStart && (
        <button type="button" className="btn primary sm" disabled={busy} onClick={() => void onStart()}>
          {busy ? 'Starting...' : 'Start tournament'}
        </button>
      )}
      {canCancel && !confirmingCancel && (
        <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setConfirmingCancel(true)}>
          Cancel tournament
        </button>
      )}
      {canCancel && confirmingCancel && (
        <span className="row" style={{ gap: 6 }}>
          <span className="t-cap muted">Cancel this tournament?</span>
          <button type="button" className="btn danger sm" disabled={busy} onClick={() => void doCancel()}>
            Yes, cancel
          </button>
          <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setConfirmingCancel(false)}>
            No
          </button>
        </span>
      )}
      <button type="button" className="btn sm" aria-pressed={infoOpen} onClick={onToggleInfo}>
        View info
      </button>
      <span className="t-cap muted">
        {gamesPlayed} / {totalGames} games played ({tournament.gamesPerPairing} per pairing)
        {tournament.status === 'in_progress' ? ` · ${runnerStatus}` : ''}
      </span>
    </div>
  );
};
