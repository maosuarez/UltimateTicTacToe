'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useFormat } from '@/hooks/useFormat';
import { Icon, Avatar, EmptyState, LoadFailed } from '@/components/ui';
import { useRanking } from '@/hooks/useRanking';
import { usePlayNow } from '@/hooks/usePlayNow';
import { usePersonStatus } from '@/hooks/usePersonStatus';
import type { FriendOnlineStatus } from '@/types/friends.types';
import type { RankingEntry } from '@/types/api.types';

const PODIUM_STYLE: Record<number, { bg: string; border: string; iconColor: string; iconName: string }> = {
  1: { bg: 'linear-gradient(140deg, rgba(234,179,8,.15), rgba(234,179,8,.05))',     border: 'rgba(234,179,8,.4)',    iconColor: '#EAB308', iconName: 'crown' },
  2: { bg: 'linear-gradient(140deg, rgba(148,163,184,.12), rgba(148,163,184,.04))', border: 'rgba(148,163,184,.35)', iconColor: '#94A3B8', iconName: 'medal' },
  3: { bg: 'linear-gradient(140deg, rgba(180,83,9,.14), rgba(180,83,9,.05))',       border: 'rgba(180,83,9,.35)',    iconColor: '#B45309', iconName: 'medal' },
};

function winRate(entry: RankingEntry): number {
  const { wins, totalMatches } = entry.stats;
  return totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;
}

function PodiumCard({ entry, isMe, status }: { entry: RankingEntry; isMe: boolean; status?: FriendOnlineStatus }): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const s = PODIUM_STYLE[entry.rank];
  const wr = winRate(entry);
  return (
    <div className="card podium-card" style={{
      padding: '20px 16px',
      background: s.bg,
      border: `1px solid ${isMe ? 'var(--blue)' : s.border}`,
      boxShadow: isMe ? '0 0 0 1px var(--blue), 0 0 18px color-mix(in srgb, var(--blue) 35%, transparent)' : undefined,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
      position: 'relative',
    }}>
      <Icon name={s.iconName} size={18} style={{ color: s.iconColor, position: 'absolute', top: 12, right: 12 }} />
      {isMe && <span className="chip blue" style={{ position: 'absolute', top: 10, left: 10, fontSize: 10 }}>{t('lobby.you')}</span>}
      <div className="t-mono" style={{ fontSize: 12, color: s.iconColor, fontWeight: 700 }}>#{entry.rank}</div>
      <Avatar name={entry.profile.username} userId={entry.profile.id} avatarUrl={entry.profile.avatarUrl} size={52} status={status} />
      <div style={{ textAlign: 'center', maxWidth: '100%' }}>
        <div className="ellipsis" style={{ fontWeight: 700, fontSize: 14 }}>{entry.profile.username}</div>
        <div className="t-mono" style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{format.number(entry.profile.rating)}</div>
      </div>
      <span className="chip green" style={{ fontSize: 11 }}>{t('ranking.winRate', { percent: format.percent(wr / 100) })}</span>
    </div>
  );
}

export default function RankingPage(): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { entries, myEntry, loading, error, refresh } = useRanking();
  const playNow = usePlayNow();
  const statusOf = usePersonStatus();

  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div className="fade-in page-pad" style={{ maxWidth: 960, margin: '0 auto' }}>
      <div className="row" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <Link href="/" className="btn ghost sm wide-only" style={{ marginBottom: 10 }}>
            <Icon name="arrow-l" size={14} /> {t('nav.home')}
          </Link>
          <h1 className="t-h1" style={{ marginBottom: 6 }}>{t('ranking.title')}</h1>
        </div>
        <div className="spacer" />
        <span className="chip amber" style={{ alignSelf: 'flex-end', marginBottom: 2, fontSize: 11 }}>
          {t('ranking.currentSeason')}
        </span>
      </div>

      {error && <LoadFailed error={error} onRetry={refresh} compact={entries.length > 0} />}
      {loading && entries.length === 0 && <div className="t-cap" role="status" style={{ textAlign: 'center', padding: 32 }}>{t('ranking.loading')}</div>}
      {!loading && !error && entries.length === 0 && (
        <EmptyState kind="friends" title={t('empty.ranking.title')} body={t('empty.ranking.body')} testId="empty-ranking"
          actions={[{ label: t('empty.ranking.play'), onClick: playNow, primary: true }]} />
      )}

      {entries.length > 0 && (
        <>
          {podium.length > 0 && (
            <div className="podium">
              {podium.map((e) => <PodiumCard key={e.rank} entry={e} isMe={e.profile.id === myEntry?.profile.id} status={statusOf(e.profile.id)} />)}
            </div>
          )}

          {rest.length > 0 && (
            <div className="card" style={{ overflow: 'hidden', marginBottom: 12 }}>
              {rest.map((e, i) => {
                const wr = winRate(e);
                const name = e.profile.username;
                return (
                  <div key={e.rank} className="ranking-row" style={{
                    borderBottom: i < rest.length - 1 ? '1px solid var(--border)' : 'none',
                    fontSize: 13,
                  }}>
                    <div className="t-mono" style={{ fontWeight: 700, color: 'var(--text-2)', textAlign: 'right' }}>
                      {e.rank}
                    </div>
                    <Avatar name={name} userId={e.profile.id} avatarUrl={e.profile.avatarUrl} size={28} status={statusOf(e.profile.id)} />
                    <div className="ellipsis" style={{ fontWeight: 600 }}>{name}</div>
                    <div className="t-mono" style={{ fontSize: 12 }}>{format.number(e.profile.rating)}</div>
                    <div className="t-cap row-sub">{t('ranking.matches', { count: e.stats.totalMatches })}</div>
                    <span className={`chip ${wr >= 60 ? 'green' : wr < 50 ? 'red' : ''}`} style={{ fontSize: 11 }}>
                      {t('ranking.winRate', { percent: format.percent(wr / 100) })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* My position — skipped when already highlighted on the podium */}
          {myEntry && myEntry.rank > 3 && (
            <div className="ranking-row" style={{
              background: 'var(--card-hi)',
              border: '1px solid var(--border-hi)',
              borderRadius: 10, fontSize: 13,
            }}>
              <div className="t-mono" style={{ fontWeight: 700, color: 'var(--text-2)', textAlign: 'right' }}>{myEntry.rank}</div>
              <Avatar name={myEntry.profile.username} userId={myEntry.profile.id} avatarUrl={myEntry.profile.avatarUrl} size={28} status={statusOf(myEntry.profile.id)} />
              <div className="row" style={{ gap: 8, minWidth: 0 }}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{myEntry.profile.username}</span>
                <span className="chip" style={{ fontSize: 10 }}>{t('lobby.you')}</span>
              </div>
              <div className="t-mono" style={{ fontSize: 12 }}>{format.number(myEntry.profile.rating)}</div>
              <div className="t-cap row-sub">{t('ranking.matches', { count: myEntry.stats.totalMatches })}</div>
              <span className="chip" style={{ fontSize: 11 }}>{t('ranking.winRate', { percent: format.percent(winRate(myEntry) / 100) })}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
