'use client';

import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/ui';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';
import { useSettingsStore } from '@/stores/settingsStore';

export function SettingsDeveloper(): React.ReactElement {
  const { t } = useTranslation();
  const { developerMode, setDeveloperMode } = useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.developer.title')}</h1>
      <SettingsGroup title={t('settings.developer.devModeGroup')}>
        <SettingsRow
          label={t('settings.developer.enableDevMode')}
          desc={t('settings.developer.enableDevModeDesc')}
          last
          control={<Switch label={t('settings.developer.enableDevMode')} on={developerMode} onChange={setDeveloperMode} />}
        />
        {developerMode && (
          <div style={{ padding: '8px 18px 10px', borderTop: '1px solid var(--border)' }}>
            <span className="chip amber" style={{ fontSize: 11 }}>
              {t('settings.developer.warning')}
            </span>
          </div>
        )}
      </SettingsGroup>
    </div>
  );
}
