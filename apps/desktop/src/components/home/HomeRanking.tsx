import React from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '@/hooks/useFormat';
import { Icon, Avatar, LoadFailed, EmptyState } from '../ui';
import type { RankingEntry } from '@/types/api.types';
import type { ErrorKey } from '@/utils/errorMessage';

interface HomeRankingProps {
  entries: RankingEntry[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: ErrorKey | null;
  myId: string | undefined;
  onRetry: () => void;
}

function Placeholders(): React.ReactElement {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} style={{ height: 36, borderRadius: 6, background: 'var(--surface-2)', border: '1px solid var(--border)', opacity: 0.5 }} />
      ))}
    </>
  );
}

/** Home's ranking card: loading, failed (with Retry) and empty are three different states. */
export function HomeRanking({ entries, status, error, myId, onRetry }: HomeRankingProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const loading = status === 'idle' || status === 'loading';

  return (
    <div className="card" style={{ padding: 20 }}>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="t-h2">{t('home.globalRanking')}</div>
        <div className="spacer" />
        <span className="chip"><Icon name="globe" size={11}/> {t('home.global')}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {loading && entries.length === 0 && <Placeholders />}
        {status === 'error' && <LoadFailed error={error ?? 'errors.generic'} onRetry={onRetry} compact />}
        {status === 'ready' && entries.length === 0 && (
          <EmptyState compact kind="friends" headingLevel={2} title={t('empty.ranking.title')} body={t('empty.ranking.body')} testId="empty-home-ranking" />
        )}
        {status !== 'error' && entries.map((entry) => {
          const isMe = myId === entry.profile.id;
          return (
            <div key={entry.profile.id} style={{
              display: 'grid', gridTemplateColumns: '24px 28px 1fr auto auto', gap: 12, alignItems: 'center',
              padding: '8px 10px', borderRadius: 6,
              background: isMe ? 'rgba(59,130,246,.10)' : 'transparent',
              border: isMe ? '1px solid rgba(59,130,246,.3)' : '1px solid transparent',
            }}>
              <div className="t-mono dim" style={{ fontSize: 12, textAlign: 'center' }}>#{entry.rank}</div>
              <Avatar name={entry.profile.username} userId={entry.profile.id} avatarUrl={entry.profile.avatarUrl} size={24} />
              <div style={{ fontWeight: isMe ? 700 : 500, fontSize: 13 }}>{entry.profile.username}</div>
              <div className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>{format.number(entry.profile.rating)}</div>
              <div className="t-mono" style={{ fontSize: 11, color: 'var(--green-text)' }}>{t('home.rankWins', { count: entry.stats.wins })}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
