import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar, LoadFailed, EmptyState } from '../components/ui';
import type { ScreenName } from '@ultimate-tricki/types';
import { useRanking } from '@/hooks/useRanking';
import type { RankingEntry } from '@/types/api.types';
import { useFormat } from '@/hooks/useFormat';

interface ViewRankingProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
}

const PODIUM_STYLE: Record<number, { bg: string; border: string; iconColor: string; iconName: string }> = {
  1: { bg: 'linear-gradient(140deg, rgba(234,179,8,.15), rgba(234,179,8,.05))',     border: 'rgba(234,179,8,.4)',    iconColor: '#EAB308', iconName: 'crown' },
  2: { bg: 'linear-gradient(140deg, rgba(148,163,184,.12), rgba(148,163,184,.04))', border: 'rgba(148,163,184,.35)', iconColor: '#94A3B8', iconName: 'medal' },
  3: { bg: 'linear-gradient(140deg, rgba(180,83,9,.14), rgba(180,83,9,.05))',       border: 'rgba(180,83,9,.35)',    iconColor: '#B45309', iconName: 'medal' },
};

function winRate(entry: RankingEntry): number {
  const { wins, totalMatches } = entry.stats;
  return totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;
}

interface PodiumCardProps {
  entry: RankingEntry;
  isMe: boolean;
}

function PodiumCard({ entry, isMe }: PodiumCardProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const s = PODIUM_STYLE[entry.rank];
  const wr = winRate(entry);
  return (
    <div className="card" style={{
      padding: '20px 16px',
      background: s.bg,
      border: `1px solid ${isMe ? 'var(--blue)' : s.border}`,
      boxShadow: isMe ? '0 0 0 1px var(--blue), 0 0 18px rgba(59,130,246,.35)' : undefined,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
      position: 'relative',
    }}>
      <Icon name={s.iconName} size={18} style={{ color: s.iconColor, position: 'absolute', top: 12, right: 12 }} />
      {isMe && <span className="chip blue" style={{ position: 'absolute', top: 10, left: 10, fontSize: 10 }}>{t('ranking.you')}</span>}
      <div className="t-mono" style={{ fontSize: 11, color: s.iconColor, fontWeight: 700 }}>#{entry.rank}</div>
      <Avatar name={entry.profile.username} userId={entry.profile.id} avatarUrl={entry.profile.avatarUrl} size={52} />
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>{entry.profile.username}</div>
        <div className="t-mono" style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{format.number(entry.profile.rating)}</div>
      </div>
      <span className="chip green" style={{ fontSize: 11 }}>{t('ranking.winRate', { percent: format.percent(wr / 100) })}</span>
    </div>
  );
}

export function ViewRanking({ navigate, blueColor: _blueColor, redColor: _redColor }: ViewRankingProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { entries, myEntry, loading, error, refresh } = useRanking();

  const podium = entries.slice(0, 3);
  const rest   = entries.slice(3);

  return (
    <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%' }}>
      {/* Header */}
      <div className="row" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <button className="btn ghost sm" onClick={() => navigate('home')} style={{ marginBottom: 10 }}>
            <Icon name="arrow-l" size={14}/> {t('nav.home')}
          </button>
          <h1 className="t-h1" style={{ marginBottom: 6 }}>{t('ranking.title')}</h1>
        </div>
        <div className="spacer"/>
        <span className="chip amber" style={{ alignSelf: 'flex-end', marginBottom: 2, fontSize: 11 }}>
          {t('ranking.currentSeason')}
        </span>
      </div>

      {error && <LoadFailed error={error} onRetry={refresh} compact={entries.length > 0} />}
      {loading && entries.length === 0 && (
        <div className="t-cap" role="status" style={{ textAlign: 'center', padding: 32 }}>{t('common.loading')}</div>
      )}
      {!loading && !error && entries.length === 0 && (
        <EmptyState
          kind="friends"
          title={t('empty.ranking.title')}
          body={t('empty.ranking.body')}
          testId="empty-ranking"
          actions={[{ label: t('empty.ranking.play'), onClick: () => navigate('game'), primary: true }]}
        />
      )}

      {entries.length > 0 && (
        <>
          {/* Podium */}
          {podium.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              {podium.map((e) => <PodiumCard key={e.rank} entry={e} isMe={e.profile.id === myEntry?.profile.id} />)}
            </div>
          )}

          {/* List 4+ */}
          {rest.length > 0 && (
            <div className="card" style={{ overflow: 'hidden', marginBottom: 12 }}>
              {rest.map((e, i) => {
                const wr = winRate(e);
                const name = e.profile.username;
                return (
                  <div key={e.rank} style={{
                    display: 'grid',
                    gridTemplateColumns: '40px 36px 1fr 100px 80px 90px',
                    gap: 10, padding: '10px 14px', alignItems: 'center',
                    borderBottom: i < rest.length - 1 ? '1px solid var(--border)' : 'none',
                    fontSize: 13,
                  }}>
                    <div className="t-mono" style={{ fontWeight: 700, color: 'var(--text-2)', textAlign: 'right' }}>
                      {e.rank}
                    </div>
                    <Avatar name={name} userId={e.profile.id} avatarUrl={e.profile.avatarUrl} size={28} />
                    <div style={{ fontWeight: 600 }}>{name}</div>
                    <div className="t-mono" style={{ fontSize: 12 }}>{format.number(e.profile.rating)}</div>
                    <div className="t-cap">{t('ranking.matches', { count: e.stats.totalMatches })}</div>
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
            <div style={{
              display: 'grid',
              gridTemplateColumns: '40px 36px 1fr 100px 80px 90px',
              gap: 10, padding: '11px 14px', alignItems: 'center',
              background: 'var(--card-hi)',
              border: '1px solid var(--border-hi)',
              borderRadius: 10, fontSize: 13,
            }}>
              <div className="t-mono" style={{ fontWeight: 700, color: 'var(--text-2)', textAlign: 'right' }}>{myEntry.rank}</div>
              <Avatar name={myEntry.profile.username} userId={myEntry.profile.id} avatarUrl={myEntry.profile.avatarUrl} size={28} />
              <div>
                <span style={{ fontWeight: 600 }}>{myEntry.profile.username}</span>
                <span className="chip" style={{ marginLeft: 8, fontSize: 10 }}>{t('ranking.you')}</span>
              </div>
              <div className="t-mono" style={{ fontSize: 12 }}>{format.number(myEntry.profile.rating)}</div>
              <div className="t-cap">{t('ranking.matches', { count: myEntry.stats.totalMatches })}</div>
              <span className="chip" style={{ fontSize: 11 }}>{t('ranking.winRate', { percent: format.percent(winRate(myEntry) / 100) })}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
