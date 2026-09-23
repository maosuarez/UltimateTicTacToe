import React from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminUsageMetrics } from '@ultimate-tricki/types';
import { AdminCountTable, AdminErrorNotice } from '@/components/settings/admin/AdminCountTable';
import { useAdminUsage } from '@/hooks/useAdminUsage';

const METRICS: ReadonlyArray<keyof AdminUsageMetrics> = [
  'registeredUsers', 'guestUsers', 'finishedMatches', 'registeredModels', 'tournamentResults', 'onlineTournaments',
];

/** Admin → Usage metrics: server-computed totals and last-30-days counts. */
export const AdminUsageMetricsPanel: React.FC = () => {
  const { t } = useTranslation();
  const { usage, loading, error, refresh } = useAdminUsage();

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <div className="t-h3">{t('settings.admin.panels.usage')}</div>
        <button className="btn sm" onClick={refresh} disabled={loading}>{t('settings.admin.refresh')}</button>
      </div>
      {error && <AdminErrorNotice error={error} />}
      {loading && !usage && <div className="t-cap">{t('common.loading')}</div>}
      {usage && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <AdminCountTable
            labelHeader={t('settings.admin.usage.metric')}
            rows={METRICS.map((k) => ({ key: k, label: t(`settings.admin.usage.${k}`), count: usage[k] }))}
          />
        </div>
      )}
    </div>
  );
};
