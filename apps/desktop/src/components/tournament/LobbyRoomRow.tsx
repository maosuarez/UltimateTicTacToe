import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { OnlineTournament, OnlineTournamentStatus } from '@ultimate-tricki/types';

const STATUS_CHIP: Record<OnlineTournamentStatus, { labelKey: string; className: string }> = {
  registering: { labelKey: 'tournament.rooms.open', className: 'chip green' },
  in_progress: { labelKey: 'tournament.rooms.running', className: 'chip blue' },
  completed: { labelKey: 'tournament.rooms.finished', className: 'chip' },
  cancelled: { labelKey: 'tournament.rooms.cancelled', className: 'chip red' },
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
  const { t } = useTranslation();
  const chip = STATUS_CHIP[tournament.status];
  const canJoin = canAct && !entered && tournament.status === 'registering' && tournament.participantCount < tournament.maxParticipants;

  return (
    <li className="lobby-room-row">
      <div className="lobby-room-main">
        <span className="model-name">{tournament.title}</span>
        <span className={chip.className}>{t(chip.labelKey)}</span>
        <span className="t-mono muted">
          {tournament.participantCount}/{tournament.maxParticipants}
        </span>
        {!tournament.isPublic && <span className="chip">{t('tournament.rooms.private')}</span>}
        {hosting && <span className="chip amber">{t('tournament.rooms.youHost')}</span>}
        {entered && <span className="chip blue">{t('tournament.rooms.entered')}</span>}
      </div>
      <div className="row">
        {canJoin && (
          <button type="button" className="btn sm" onClick={onJoin}>
            {t('tournament.rooms.join')}
          </button>
        )}
        <button type="button" className={`btn sm${hosting ? ' primary' : ''}`} disabled={!canAct} onClick={onOpen}>
          {hosting && tournament.status === 'registering' ? t('tournament.rooms.manage') : tournament.status === 'registering' ? t('tournament.rooms.enterRoom') : t('tournament.rooms.view')}
        </button>
      </div>
    </li>
  );
};
