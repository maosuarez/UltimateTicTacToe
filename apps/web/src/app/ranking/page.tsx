'use client';

// Same screen as apps/desktop/src/pages/RankingPage.tsx.
import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { EmptyState, LoadFailed, PageHeader } from '@/components/ui';
import { Podium } from '@/components/ranking/Podium';
import { RankingRow } from '@/components/ranking/RankingRow';
import { usePlayNow } from '@/hooks/usePlayNow';
import { useRanking } from '@/hooks/useRanking';

export default function RankingPage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const playNow = usePlayNow();
  const { entries, myEntry, loading, error, refresh } = useRanking();
  const myId = myEntry?.profile.id ?? null;
  const open = useCallback((userId: string): void => router.push(`/profile/${userId}`), [router]);
  const listed = entries.some((e) => e.profile.id === myId);
  const rows = [...entries.slice(3), ...(myEntry && !listed ? [myEntry] : [])];

  return (
    <div className="fade-in page">
      <div className="page-body">
        <PageHeader title={t('ranking.title')} subtitle={t('ranking.subtitle')} onBack={() => router.push('/')} />
        {error && <LoadFailed error={error} onRetry={refresh} compact={entries.length > 0} />}
        {loading && entries.length === 0 && <div className="t-cap page-loading" role="status">{t('ranking.loading')}</div>}
        {!loading && !error && entries.length === 0 && (
          <EmptyState kind="friends" title={t('empty.ranking.title')} body={t('empty.ranking.body')} testId="empty-ranking"
            actions={[{ label: t('empty.ranking.play'), onClick: playNow, primary: true }]} />
        )}
        {entries.length > 0 && (
          <div className="ranking-grid">
            <Podium top={entries.slice(0, 3)} myId={myId} onOpen={open} />
            <div className="ranking-list">
              {rows.map((e) => <RankingRow key={e.profile.id} entry={e} mine={e.profile.id === myId} onOpen={open} />)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
