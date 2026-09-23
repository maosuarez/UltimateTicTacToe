import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { AdminDownloadsPanel } from '@/components/settings/admin/AdminDownloadsPanel';
import { AdminImportModelPanel } from '@/components/settings/admin/AdminImportModelPanel';
import { AdminUsageMetricsPanel } from '@/components/settings/admin/AdminUsageMetricsPanel';
import { AdminUsersPanel } from '@/components/settings/admin/AdminUsersPanel';

type AdminPanelKey = 'downloads' | 'import' | 'users' | 'usage';

const PANELS: ReadonlyArray<AdminPanelKey> = ['downloads', 'import', 'users', 'usage'];

interface AdminSectionProps {
  navigate: (screen: ScreenName) => void;
}

/** Settings → Admin (shown only when the server confirms the user is an admin). */
export const AdminSection: React.FC<AdminSectionProps> = ({ navigate }) => {
  const { t } = useTranslation();
  const [panel, setPanel] = useState<AdminPanelKey>('downloads');

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 6 }}>{t('settings.admin.title')}</div>
      <div className="t-cap" style={{ marginBottom: 18 }}>{t('settings.admin.subtitle')}</div>
      <div className="row" role="tablist" style={{ gap: 4, marginBottom: 20 }}>
        {PANELS.map((p) => (
          <button
            key={p}
            role="tab"
            aria-selected={panel === p}
            className="btn sm"
            style={panel === p ? { background: 'var(--card-hi)' } : undefined}
            onClick={() => setPanel(p)}
          >
            {t(`settings.admin.panels.${p}`)}
          </button>
        ))}
      </div>
      {panel === 'downloads' && <AdminDownloadsPanel />}
      {panel === 'import' && <AdminImportModelPanel onImported={() => navigate('ai-builder')} />}
      {panel === 'users' && <AdminUsersPanel />}
      {panel === 'usage' && <AdminUsageMetricsPanel />}
    </div>
  );
};
