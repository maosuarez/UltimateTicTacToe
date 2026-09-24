'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar } from '@/components/ui';
import { useRanking } from '@/hooks/useRanking';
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

function PodiumCard({ entry, isMe }: { entry: RankingEntry; isMe: boolean }): React.ReactElement {
  const { t } = useTranslation();
  const s = PODIUM_STYLE[entry.rank];
  const wr = winRate(entry);
  return (
    <div className="card" style={{
      padding: '20px 16px',
      background: s.bg,
      border: `1px solid ${isMe ? 'var(--blue)' : s.border}`,
      boxShadow: isMe ? '0 0 0 1px var(--blue), 0 0 18px color-mix(in srgb, var(--blue) 35%, transparent)' : undefined,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
      position: 'relative',
    }}>
      <Icon name={s.iconName} size={18} style={{ color: s.iconColor, position: 'absolute', top: 12, right: 12 }} />
      {isMe && <span className="chip blue" style={{ position: 'absolute', top: 10, left: 10, fontSize: 10 }}>{t('lobby.you')}</span>}
      <div className="t-mono" style={{ fontSize: 11, color: s.iconColor, fontWeight: 700 }}>#{entry.rank}</div>
      <Avatar name={entry.profile.username} size={52} status="online" />
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>{entry.profile.username}</div>
        <div className="t-mono" style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{entry.profile.rating}</div>
      </div>
      <span className="chip green" style={{ fontSize: 11 }}>{t('ranking.winRate', { percent: wr })}</span>
    </div>
  );
}

export default function RankingPage(): React.ReactElement {
  const { t } = useTranslation();
  const { entries, myEntry, loading, error } = useRanking();

  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div className="fade-in" style={{ padding: 28, maxWidth: 960, margin: '0 auto' }}>
      <div className="row" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <Link href="/" className="btn ghost sm" style={{ marginBottom: 10 }}>
            <Icon name="arrow-l" size={14} /> {t('nav.home')}
          </Link>
          <div className="t-h1" style={{ marginBottom: 6 }}>{t('ranking.title')}</div>
        </div>
        <div className="spacer" />
        <span className="chip amber" style={{ alignSelf: 'flex-end', marginBottom: 2, fontSize: 11 }}>
          {t('ranking.currentSeason')}
        </span>
      </div>

      {loading && <div className="t-cap" style={{ textAlign: 'center', padding: 32 }}>{t('ranking.loading')}</div>}
      {error && !loading && (
        <div className="t-cap" style={{ textAlign: 'center', padding: 32, color: 'var(--red)' }}>
          {t('ranking.errorLoading', { error })}
        </div>
      )}

      {!loading && !error && (
        <>
          {podium.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              {podium.map((e) => <PodiumCard key={e.rank} entry={e} isMe={e.profile.id === myEntry?.profile.id} />)}
            </div>
          )}

          {rest.length > 0 && (
            <div className="card" style={{ overflow: 'hidden', marginBottom: 12 }}>
              {rest.map((e, i) => {
                const wr = winRate(e);
                const name = e.profile.username;
                return (
                  <div key={e.rank} style={{
                    display: 'grid',
                    gridTemplateColumns: '40px 36px 1fr 100px 80px 90px',
                    gap: 'var(--density-gap)', padding: 'var(--density-item-py) 14px', alignItems: 'center',
                    borderBottom: i < rest.length - 1 ? '1px solid var(--border)' : 'none',
                    fontSize: 13,
                  }}>
                    <div className="t-mono" style={{ fontWeight: 700, color: 'var(--text-2)', textAlign: 'right' }}>
                      {e.rank}
                    </div>
                    <Avatar name={name} size={28} />
                    <div style={{ fontWeight: 600 }}>{name}</div>
                    <div className="t-mono" style={{ fontSize: 12 }}>{e.profile.rating}</div>
                    <div className="t-cap">{t('ranking.matches', { count: e.stats.totalMatches })}</div>
                    <span className={`chip ${wr >= 60 ? 'green' : wr < 50 ? 'red' : ''}`} style={{ fontSize: 11 }}>
                      {t('ranking.winRate', { percent: wr })}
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
              gap: 'var(--density-gap)', padding: 'var(--density-item-py) 14px', alignItems: 'center',
              background: 'var(--card-hi)',
              border: '1px solid var(--border-hi)',
              borderRadius: 10, fontSize: 13,
            }}>
              <div className="t-mono" style={{ fontWeight: 700, color: 'var(--text-2)', textAlign: 'right' }}>{myEntry.rank}</div>
              <Avatar name={myEntry.profile.username} size={28} status="online" />
              <div>
                <span style={{ fontWeight: 600 }}>{myEntry.profile.username}</span>
                <span className="chip" style={{ marginLeft: 8, fontSize: 10 }}>{t('lobby.you')}</span>
              </div>
              <div className="t-mono" style={{ fontSize: 12 }}>{myEntry.profile.rating}</div>
              <div className="t-cap">{t('ranking.matches', { count: myEntry.stats.totalMatches })}</div>
              <span className="chip" style={{ fontSize: 11 }}>{t('ranking.winRate', { percent: winRate(myEntry) })}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
