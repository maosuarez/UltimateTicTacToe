import type { FC } from 'react';
import type { OnlineTournament, OnlineTournamentStatus } from '@ultimate-tricki/types';

const STATUS_CHIP: Record<OnlineTournamentStatus, { label: string; className: string }> = {
  registering: { label: 'Open', className: 'chip green' },
  in_progress: { label: 'Running', className: 'chip blue' },
  completed: { label: 'Finished', className: 'chip' },
  cancelled: { label: 'Cancelled', className: 'chip red' },
};

export interface LobbyRoomRowProps {
  tournament: OnlineTournament;
  canAct: boolean;
  /** The signed-in user already has an agent in this room. */
  entered: boolean;
  /** The signed-in user created this room (only the host can start it). */
  hosting: boolean;
  onJoin: () => void;
  onOpen: () => void;
}

/** One row of the online tournament lobby list. */
export const LobbyRoomRow: FC<LobbyRoomRowProps> = ({ tournament, canAct, entered, hosting, onJoin, onOpen }) => {
  const chip = STATUS_CHIP[tournament.status];
  const canJoin = canAct && !entered && tournament.status === 'registering' && tournament.participantCount < tournament.maxParticipants;

  return (
    <li className="lobby-room-row">
      <div className="lobby-room-main">
        <span className="model-name">{tournament.title}</span>
        <span className={chip.className}>{chip.label}</span>
        <span className="t-mono muted">
          {tournament.participantCount}/{tournament.maxParticipants}
        </span>
        {!tournament.isPublic && <span className="chip">Private</span>}
        {hosting && <span className="chip amber">You host</span>}
        {entered && <span className="chip blue">Entered</span>}
      </div>
      <div className="row">
        {canJoin && (
          <button type="button" className="btn sm" onClick={onJoin}>
            Join
          </button>
        )}
        <button type="button" className={`btn sm${hosting ? ' primary' : ''}`} disabled={!canAct} onClick={onOpen}>
          {hosting && tournament.status === 'registering' ? 'Manage & start' : tournament.status === 'registering' ? 'Enter room' : 'View'}
        </button>
      </div>
    </li>
  );
};
