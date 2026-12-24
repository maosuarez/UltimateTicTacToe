import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { EmptyState, LoadFailed, PageHeader } from '@/components/ui';
import { Podium } from '@/components/ranking/Podium';
import { RankingRow } from '@/components/ranking/RankingRow';
import { useRanking } from '@/hooks/useRanking';

interface ViewRankingProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  navigateToProfile?: (userId: string) => void;
}

export function ViewRanking({ navigate, navigateToProfile }: ViewRankingProps): React.ReactElement {
  const { t } = useTranslation();
  const { entries, myEntry, loading, error, refresh } = useRanking();
  const myId = myEntry?.profile.id ?? null;
  const open = (userId: string): void => navigateToProfile?.(userId);
  const listed = entries.some((e) => e.profile.id === myId);
  const rows = [...entries.slice(3), ...(myEntry && !listed ? [myEntry] : [])];

  return (
    <div className="fade-in page">
      <div className="page-body">
        <PageHeader title={t('ranking.title')} subtitle={t('ranking.subtitle')} onBack={() => navigate('home')} />
        {error && <LoadFailed error={error} onRetry={refresh} compact={entries.length > 0} />}
        {loading && entries.length === 0 && <div className="t-cap page-loading" role="status">{t('common.loading')}</div>}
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
