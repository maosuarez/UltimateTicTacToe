'use client';

// Same screen as apps/desktop/src/pages/HistoryPage.tsx.
import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import type { RemoteMatch } from '@/types/match.types';
import { SignInPrompt } from '@/components/layout/SignInPrompt';
import { EmptyState, LoadFailed, PageHeader } from '@/components/ui';
import { HistorySummary } from '@/components/history/HistorySummary';
import { MatchCard } from '@/components/history/MatchCard';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useFormat } from '@/hooks/useFormat';
import { useMatchHistory } from '@/hooks/useMatchHistory';
import { usePlayNow } from '@/hooks/usePlayNow';
import { filterMatches, groupByDay, historyTotals, type HistoryFilter } from '@/utils/historyView';

/** Each card reads its board from the server, so they come in pages. */
const PAGE = 20;

/** Every finished match of the account, each one ready to be replayed. */
export default function HistoryPage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const format = useFormat();
  const playNow = usePlayNow();
  const { matches, loading, error, refresh } = useMatchHistory();
  const { session, configured } = useAuthSession();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [shown, setShown] = useState(PAGE);
  const openReplay = useCallback((match: RemoteMatch): void => router.push(`/replays/${match.id}`), [router]);

  if (configured && !session) return <SignInPrompt title={t('nav.history')} body={t('history.signInToSee')} />;

  const viewerId = session?.userId ?? null;
  const filtered = filterMatches(matches, filter);
  const changeFilter = (next: HistoryFilter): void => { setFilter(next); setShown(PAGE); };
  const play = { label: t('empty.history.play'), onClick: playNow, primary: true };

  return (
    <div className="fade-in page">
      <div className="page-body">
        <PageHeader title={t('history.title')} subtitle={loading ? t('history.loadingMatches') : t('history.subtitle')} onBack={() => router.push('/')} />

        {error && <LoadFailed error={error} onRetry={refresh} compact={matches.length > 0} />}
        {loading && matches.length === 0 && <div className="t-cap page-loading" role="status">{t('history.loading')}</div>}
        {!loading && !error && matches.length === 0 && (
          <EmptyState kind="replays" title={t('empty.history.title')} body={t('empty.history.body')} testId="empty-history" actions={[play]} />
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
                  {d.matches.map((m) => <MatchCard key={m.id} match={m} viewerId={viewerId} blueColor="var(--blue)" redColor="var(--red)" onOpen={openReplay} />)}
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
