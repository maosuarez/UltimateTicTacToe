import { type FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OnlineTournamentStatus } from '@ultimate-tricki/types';
import { EmptyState, Icon, NoResults, TabList, TabPanel } from '@/components/ui';
import { useOnlineLobby } from '@/hooks/useOnlineLobby';
import { useOnlineTournamentStore } from '@/stores/tournamentStore';
import { CreateTournamentModal } from './CreateTournamentModal';
import { JoinTournamentPanel } from './JoinTournamentPanel';
import { LobbyRoomRow } from './LobbyRoomRow';

export type LobbyFilter = 'all' | 'open' | 'running' | 'finished';
const FILTERS: readonly LobbyFilter[] = ['all', 'open', 'running', 'finished'];

const FILTER_STATUSES: Record<LobbyFilter, readonly OnlineTournamentStatus[] | null> = {
  all: null,
  open: ['registering'],
  running: ['in_progress'],
  finished: ['completed', 'cancelled'],
};

export interface OnlineTournamentLobbyProps {
  currentUserId: string | null;
}

/** Public lobby of online tournaments: filter, join, create, or open one you're already in. */
export const OnlineTournamentLobby: FC<OnlineTournamentLobbyProps> = ({ currentUserId }) => {
  const { t } = useTranslation();
  const { lobby, status, error, refresh } = useOnlineLobby();
  const open = useOnlineTournamentStore((s) => s.open);
  // Opening a room that fails leaves no tournament open, so the lobby must show why.
  const actionError = useOnlineTournamentStore((s) => s.actionError);
  const [opening, setOpening] = useState(false);
  const [filter, setFilter] = useState<LobbyFilter>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const visible = useMemo(() => {
    const statuses = FILTER_STATUSES[filter];
    return statuses === null ? lobby : lobby.filter((t) => statuses.includes(t.status));
  }, [lobby, filter]);

  const canAct = currentUserId !== null;

  const openTournament = (id: string): void => {
    if (currentUserId === null || opening) return;
    setOpening(true);
    void open(id, currentUserId).finally(() => setOpening(false));
  };

  return (
    <div className="online-lobby" data-testid="online-tournament-lobby">
      {!canAct && (
        <div className="tournament-alert warn" role="status">
          <Icon name="lock" size={14} /> {t('tournament.lobby.signIn')}
        </div>
      )}
      {actionError !== null && !showCreate && joiningId === null && (
        <div className="tournament-alert err" role="alert">
          <Icon name="x" size={14} /> {t('tournament.lobby.openFailed', { reason: actionError })}
        </div>
      )}
      {opening && <div className="muted" role="status">{t('tournament.lobby.opening')}</div>}
      {error !== null && (
        <div className="tournament-alert err" role="alert">
          <Icon name="x" size={14} /> {error}
          <button type="button" className="btn ghost sm" onClick={refresh} style={{ marginLeft: 8 }}>{t('common.retry')}</button>
        </div>
      )}

      <div className="row online-lobby-toolbar">
        <TabList
          id="lobby-filter"
          label={t('a11y.tournamentFilter')}
          tabs={FILTERS.map((f) => ({ key: f, label: t(`tournament.lobby.filters.${f}`) }))}
          value={filter}
          onChange={setFilter}
          className="row lobby-filters"
          tabClassName={(on) => `btn sm${on ? ' active' : ''}`}
        />
        <button type="button" className="btn primary sm" disabled={!canAct} onClick={() => setShowCreate(true)}>
          <Icon name="plus" size={14} /> {t('tournament.lobby.create')}
        </button>
      </div>

      <TabPanel id="lobby-filter" value={filter} style={{ display: 'contents' }}>
      {status === 'loading' && lobby.length === 0 && <div className="muted" role="status">{t('tournament.lobby.loading')}</div>}
      {status === 'ready' && lobby.length === 0 && (
        <EmptyState
          kind="rooms"
          title={t('empty.tournaments.title')}
          body={t('empty.tournaments.body')}
          testId="empty-tournaments"
          actions={canAct ? [{ label: t('empty.tournaments.create'), onClick: () => setShowCreate(true), primary: true }] : []}
        />
      )}
      {lobby.length > 0 && visible.length === 0 && <NoResults onClear={() => setFilter('all')} />}
      {visible.length > 0 && (
        <ul className="lobby-room-list" aria-label={t('tournament.lobby.list')}>
          {visible.map((t) => (
            <LobbyRoomRow key={t.id} tournament={t} canAct={canAct} entered={currentUserId !== null && t.entrantUserIds.includes(currentUserId)} hosting={t.hostId === currentUserId} onJoin={() => setJoiningId(t.id)} onOpen={() => openTournament(t.id)} />
          ))}
        </ul>
      )}
      </TabPanel>

      {showCreate && currentUserId !== null && <CreateTournamentModal currentUserId={currentUserId} onClose={() => setShowCreate(false)} />}
      {joiningId !== null && currentUserId !== null && (
        <JoinTournamentPanel tournamentId={joiningId} currentUserId={currentUserId} onClose={() => setJoiningId(null)} />
      )}
    </div>
  );
};
