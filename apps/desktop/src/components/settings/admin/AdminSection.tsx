import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { TabList, TabPanel } from '@/components/ui';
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
      <h1 className="t-h1" style={{ marginBottom: 6 }}>{t('settings.admin.title')}</h1>
      <div className="t-cap" style={{ marginBottom: 18 }}>{t('settings.admin.subtitle')}</div>
      <TabList
        id="admin"
        label={t('settings.admin.title')}
        tabs={PANELS.map((p) => ({ key: p, label: t(`settings.admin.panels.${p}`) }))}
        value={panel}
        onChange={setPanel}
        className="row"
        style={{ gap: 4, marginBottom: 20 }}
        tabClassName={() => 'btn sm'}
        tabStyle={(on) => (on ? { background: 'var(--card-hi)' } : {})}
      />
      <TabPanel id="admin" value={panel}>
      {panel === 'downloads' && <AdminDownloadsPanel />}
      {panel === 'import' && <AdminImportModelPanel onImported={() => navigate('ai-builder')} />}
      {panel === 'users' && <AdminUsersPanel />}
      {panel === 'usage' && <AdminUsageMetricsPanel />}
      </TabPanel>
    </div>
  );
};
