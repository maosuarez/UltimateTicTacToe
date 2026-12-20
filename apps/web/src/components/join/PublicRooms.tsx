'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Icon, Avatar, EmptyState, LoadFailed, NoResults } from '@/components/ui';
import { usePublicRooms } from '@/hooks/usePublicRooms';
import { usePlayNow } from '@/hooks/usePlayNow';
import type { RoomListing } from '@/services/supabase.service';

type FilterKey = 'all' | 'blitz' | 'rapid' | 'ranked';
const FILTER_KEYS: FilterKey[] = ['all', 'blitz', 'rapid', 'ranked'];

function timeControlLabel(t: TFunction, key: string): string {
  const labels: Record<string, string> = {
    none: t('join.timeControls.none'),
    blitz: t('join.timeControls.blitz'),
    rapid: t('join.timeControls.rapid'),
    custom: t('join.timeControls.custom'),
  };
  return labels[key] ?? key;
}

function relativeTime(t: TFunction, isoStr: string): string {
  const mins = Math.floor((Date.now() - new Date(isoStr).getTime()) / 60_000);
  if (mins < 1) return t('join.now');
  if (mins === 1) return t('join.oneMinAgo');
  return t('join.minAgo', { count: mins });
}

function matches(r: RoomListing, filter: FilterKey, search: string): boolean {
  if (filter === 'blitz' && r.timeControl !== 'blitz') return false;
  if (filter === 'rapid' && r.timeControl !== 'rapid') return false;
  if (filter === 'ranked' && !r.isPublic) return false;
  return !search || r.hostName.toLowerCase().includes(search.toLowerCase());
}

export function PublicRooms({ nameReady, onJoin }: { nameReady: boolean; onJoin: (code: string) => void }): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const playNow = usePlayNow();
  const { rooms, loading, error, retry } = usePublicRooms();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [search, setSearch] = useState('');
  const filtered = rooms.filter((r) => matches(r, filter, search));
  const clear = (): void => { setFilter('all'); setSearch(''); };
  const noRooms = rooms.length === 0 && !loading && !error;

  return (
    <>
      <div className="card" style={{ padding: 14, marginBottom: 12 }}>
        <div className="row wrap" style={{ gap: 10 }}>
          <div className="row" style={{ padding: '6px 10px', background: 'var(--surface-2)', borderRadius: 8, border: '1px solid var(--border)', flex: '1 1 200px', gap: 8 }}>
            <Icon name="search" size={14} style={{ color: 'var(--text-3)' }} />
            <input
              style={{ background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 13, width: '100%' }}
              placeholder={t('join.searchPlaceholder')}
              aria-label={t('join.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="row wrap" style={{ gap: 4 }}>
            {FILTER_KEYS.map((k) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className="btn sm"
                aria-pressed={filter === k}
                style={{
                  background: filter === k ? 'var(--card-hi)' : 'transparent',
                  border: filter === k ? '1px solid var(--border-hi)' : '1px solid transparent',
                  color: filter === k ? 'var(--text)' : 'var(--text-2)',
                }}
              >{t(`join.filters.${k}`)}</button>
            ))}
          </div>
        </div>
      </div>

      {error && <LoadFailed error={error} onRetry={retry} compact={rooms.length > 0} />}
      {loading && rooms.length === 0 && (
        <div role="status" style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>{t('join.loadingGames')}</div>
      )}
      {noRooms && (
        <EmptyState
          kind="rooms"
          title={t('empty.rooms.title')}
          body={t('empty.rooms.body')}
          testId="empty-rooms"
          actions={[
            { label: t('empty.rooms.create'), onClick: () => router.push('/create'), primary: true },
            { label: t('empty.rooms.local'), onClick: playNow },
          ]}
        />
      )}
      {rooms.length > 0 && filtered.length === 0 && <NoResults onClear={clear} />}
      {filtered.length > 0 && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="room-row room-row-head" style={{
            padding: '10px 16px', borderBottom: '1px solid var(--border)', background: 'var(--surface-2)',
            fontSize: 11, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase' as const, color: 'var(--text-3)',
          }}>
            <div>{t('join.table.room')}</div><div>{t('join.table.host')}</div><div>{t('join.table.mode')}</div><div>{t('join.table.created')}</div><div>{t('join.table.players')}</div><div></div>
          </div>
          {filtered.map((r) => (
            <div key={r.id} className="room-row" style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
              <div className="t-mono" style={{ fontWeight: 600 }}>{r.code}</div>
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                <Avatar name={r.hostName} size={26} status="online" />
                <div style={{ minWidth: 0 }}>
                  <div className="ellipsis" style={{ fontWeight: 600 }}>{r.hostName}</div>
                  <div className="t-cap t-mono">{r.hostElo > 0 ? `ELO ${r.hostElo}` : '—'}</div>
                </div>
              </div>
              <div className="t-mono" style={{ fontSize: 12 }}>{r.exactTime ?? timeControlLabel(t, r.timeControl)}</div>
              <div className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>{relativeTime(t, r.createdAt)}</div>
              <div className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>1/2</div>
              <button className="btn sm primary" aria-label={t('join.joinHost', { name: r.hostName })} disabled={!nameReady} onClick={() => onJoin(r.code)}>{t('join.join')}</button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
