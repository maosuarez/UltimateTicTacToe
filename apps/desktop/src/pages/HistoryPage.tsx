import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import type { RemoteMatch } from '@/types/match.types';
import { useUserStore } from '@/stores/userStore';
import { EmptyState, LoadFailed, PageHeader } from '@/components/ui';
import { HistorySummary } from '@/components/history/HistorySummary';
import { MatchCard } from '@/components/history/MatchCard';
import { useMatchHistory } from '@/hooks/useMatchHistory';
import { useFormat } from '@/hooks/useFormat';
import { filterMatches, groupByDay, historyTotals, type HistoryFilter } from '@/utils/historyView';

/** Each card reads its board from the server, so they come in pages. */
const PAGE = 20;

interface ViewHistoryProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  onSelectReplay: (match: RemoteMatch) => void;
}

/** Every finished match of the account, each one ready to be replayed. */
export function ViewHistory({ navigate, blueColor, redColor, onSelectReplay }: ViewHistoryProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { matches, loading, error, refresh } = useMatchHistory();
  const viewerId = useUserStore((s) => s.session?.userId ?? null);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [shown, setShown] = useState(PAGE);

  const filtered = filterMatches(matches, filter);
  const changeFilter = (next: HistoryFilter): void => { setFilter(next); setShown(PAGE); };
  const play = { label: t('empty.history.play'), onClick: () => navigate('game'), primary: true };

  return (
    <div className="fade-in page">
      <div className="page-body">
        <PageHeader title={t('history.title')} subtitle={loading ? t('history.loadingMatches') : t('history.subtitle')} onBack={() => navigate('home')} />

        {error && <LoadFailed error={error} onRetry={refresh} compact={matches.length > 0} />}
        {loading && matches.length === 0 && <div className="t-cap page-loading" role="status">{t('history.loading')}</div>}
        {!loading && !error && matches.length === 0 && (
          <EmptyState kind="replays" title={t('empty.replays.title')} body={t('empty.history.body')} testId="empty-history" actions={[play]} />
        )}

        {matches.length > 0 && (
          <>
            <HistorySummary filter={filter} onFilter={changeFilter} totals={historyTotals(filtered, filter, viewerId)} />
            {filtered.length === 0 && filter !== 'all' && (
              <EmptyState kind="replays" compact title={t(`history.emptyFilter.${filter}`)} testId="empty-history-filter" actions={[play]} />
            )}
            {groupByDay(filtered.slice(0, shown), new Date()).map((d) => (
              <section key={d.key} className="history-day">
                <h2 className="t-h3">{d.day === 'date' ? format.date(d.at, 'long') : t(`history.${d.day}`)}</h2>
                <div className="match-grid">
                  {d.matches.map((m) => <MatchCard key={m.id} match={m} viewerId={viewerId} blueColor={blueColor} redColor={redColor} onOpen={onSelectReplay} />)}
                </div>
              </section>
            ))}
            {filtered.length > shown && (
              <button type="button" className="btn page-more" onClick={() => setShown((n) => n + PAGE)}>{t('history.showMore', { count: filtered.length - shown })}</button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
