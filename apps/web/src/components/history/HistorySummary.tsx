'use client';

import { useTranslation } from 'react-i18next';
import { TabList, TabPanel } from '@/components/ui';
import { HISTORY_FILTERS, type HistoryFilter, type HistoryTotals } from '@/utils/historyView';

interface HistorySummaryProps {
  filter: HistoryFilter;
  onFilter: (filter: HistoryFilter) => void;
  totals: HistoryTotals;
}

/** The filter as the tabs of a folder: the numbers inside belong to the open one. */
export function HistorySummary({ filter, onFilter, totals }: HistorySummaryProps): React.ReactElement {
  const { t } = useTranslation();
  const local = filter === 'local';
  const parts = [
    { key: 'left', count: totals.left, label: local ? t('history.sideWins', { side: 'X' }) : t('history.wins'), text: local ? 'var(--blue-text)' : 'var(--green-text)', bar: local ? 'var(--blue)' : 'var(--green)' },
    { key: 'draws', count: totals.draws, label: t('history.draws'), text: 'var(--text)', bar: 'var(--text-3)' },
    { key: 'right', count: totals.right, label: local ? t('history.sideWins', { side: 'O' }) : t('history.losses'), text: local ? 'var(--red-text)' : 'var(--danger-text)', bar: local ? 'var(--red)' : 'var(--danger)' },
  ];
  return (
    <section className="card history-summary">
      <TabList
        id="history"
        label={t('history.filter.label')}
        tabs={HISTORY_FILTERS.map((key) => ({ key, label: t(`history.filter.${key}`) }))}
        value={filter}
        onChange={onFilter}
        className="folder-tabs"
        tabClassName={(on) => `folder-tab${on ? ' active' : ''}`}
      />
      <TabPanel id="history" value={filter} className="history-totals">
        <div className="history-numbers">
          <div className="history-played"><b>{totals.played}</b><span>{t('history.played', { count: totals.played })}</span></div>
          {parts.map((p) => (
            <div key={p.key} data-testid={`history-${p.key}`}><b style={{ color: p.text }}>{p.count}</b><span>{p.label}</span></div>
          ))}
        </div>
        {parts.some((p) => p.count > 0) && (
          <div className="history-bar" aria-hidden="true">
            {parts.map((p) => (p.count > 0 ? <span key={p.key} style={{ flex: p.count, background: p.bar }} /> : null))}
          </div>
        )}
        {totals.locals > 0 && <p className="t-cap history-note">{t('history.localNote', { count: totals.locals })}</p>}
      </TabPanel>
    </section>
  );
}
