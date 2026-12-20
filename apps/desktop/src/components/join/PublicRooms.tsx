import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { Icon, Avatar, EmptyState, LoadFailed, NoResults } from '../ui';
import { usePublicRooms } from '@/hooks/usePublicRooms';
import type { RoomListing } from '@/types/api.types';

type FilterKey = 'all' | 'blitz' | 'rapid' | 'ranked';

const FILTERS: [FilterKey, string][] = [
  ['all', 'All'],
  ['blitz', 'Blitz'],
  ['rapid', 'Rapid'],
  ['ranked', 'Ranked'],
];

const TIME_CONTROL_LABEL: Record<RoomListing['timeControl'], string> = {
  none:   'No limit',
  blitz:  'Blitz 5+3',
  rapid:  'Rapid 10+5',
  custom: 'Custom',
};

const COLUMNS = '110px 1fr 140px 120px 80px 110px';

function relativeTime(isoStr: string): string {
  const mins = Math.floor((Date.now() - new Date(isoStr).getTime()) / 60_000);
  if (mins < 1) return 'now';
  if (mins === 1) return '1 min ago';
  return `${mins} min ago`;
}

function matches(r: RoomListing, filter: FilterKey, search: string): boolean {
  if (filter === 'blitz' && r.timeControl !== 'blitz') return false;
  if (filter === 'rapid' && r.timeControl !== 'rapid') return false;
  if (filter === 'ranked' && !r.isPublic) return false;
  return !search || r.hostName.toLowerCase().includes(search.toLowerCase());
}

interface PublicRoomsProps {
  navigate: (screen: ScreenName) => void;
  joinReady: boolean;
  onJoin: (code: string) => void;
}

export function PublicRooms({ navigate, joinReady, onJoin }: PublicRoomsProps): React.ReactElement {
  const { t } = useTranslation();
  const { rooms, loading, error, retry } = usePublicRooms();
  const [filter, setFilter] = React.useState<FilterKey>('all');
  const [search, setSearch] = React.useState('');
  const filtered = rooms.filter((r) => matches(r, filter, search));
  const clear = (): void => { setFilter('all'); setSearch(''); };

  return (
    <>
      <div className="card" style={{ padding: 14, marginBottom: 12 }}>
        <div className="row" style={{ gap: 10 }}>
          <div className="row" style={{
            padding: '6px 10px', background: 'var(--surface-2)', borderRadius: 8,
            border: '1px solid var(--border)', flex: 1, gap: 8,
          }}>
            <Icon name="search" size={14} style={{ color: 'var(--text-3)' }}/>
            <input
              style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)', fontSize: 13, width: '100%' }}
              placeholder="Search by host..."
              aria-label={t('a11y.searchHosts')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="row" role="group" aria-label={t('a11y.roomFilter')} style={{ gap: 4 }}>
            {FILTERS.map(([k, l]) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                aria-pressed={filter === k}
                className="btn sm"
                style={{
                  background: filter === k ? 'var(--card-hi)' : 'transparent',
                  border: filter === k ? '1px solid var(--border-hi)' : '1px solid transparent',
                  color: filter === k ? 'var(--text)' : 'var(--text-2)',
                }}
              >{l}</button>
            ))}
          </div>
        </div>
      </div>

      {error && <LoadFailed error={error} onRetry={retry} compact={rooms.length > 0} />}
      {loading && rooms.length === 0 && (
        <div role="status" style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>Loading games…</div>
      )}
      {rooms.length === 0 && !loading && !error && (
        <EmptyState
          kind="rooms"
          title={t('empty.rooms.title')}
          body={t('empty.rooms.body')}
          testId="empty-rooms"
          actions={[
            { label: t('empty.rooms.create'), onClick: () => navigate('create'), primary: true },
            { label: t('empty.rooms.local'), onClick: () => navigate('game') },
          ]}
        />
      )}
      {rooms.length > 0 && filtered.length === 0 && <NoResults onClear={clear} />}
      {filtered.length > 0 && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{
            display: 'grid', gridTemplateColumns: COLUMNS, gap: 12, padding: '10px 16px',
            borderBottom: '1px solid var(--border)', background: 'var(--surface-2)',
            fontSize: 11, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase' as const, color: 'var(--text-3)',
          }}>
            <div>Room</div><div>Host</div><div>Mode</div><div>Created</div><div>Players</div><div></div>
          </div>
          {filtered.map((r) => (
            <div key={r.id} style={{
              display: 'grid', gridTemplateColumns: COLUMNS, gap: 12, padding: '12px 16px', alignItems: 'center',
              borderBottom: '1px solid var(--border)', fontSize: 13,
            }}>
              <div className="t-mono" style={{ fontWeight: 600 }}>{r.code}</div>
              <div className="row" style={{ gap: 10 }}>
                <Avatar name={r.hostName} size={26} />
                <div>
                  <div style={{ fontWeight: 600 }}>{r.hostName}</div>
                  <div className="t-cap t-mono">{r.hostElo > 0 ? `ELO ${r.hostElo}` : '—'}</div>
                </div>
              </div>
              <div className="t-mono" style={{ fontSize: 12 }}>{r.exactTime ?? TIME_CONTROL_LABEL[r.timeControl]}</div>
              <div className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>{relativeTime(r.createdAt)}</div>
              <div className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>1/2</div>
              <button className="btn sm primary" disabled={!joinReady} aria-label={t('a11y.joinHost', { name: r.hostName })} onClick={() => onJoin(r.code)}>
                Join
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
