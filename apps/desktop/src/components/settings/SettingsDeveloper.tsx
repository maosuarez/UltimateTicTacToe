import React from 'react';
import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/ui';
import type { ScreenName } from '@ultimate-tricki/types';
import { useSettingsStore } from '@/stores/settingsStore';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';

interface SettingsDeveloperProps {
  navigate: (screen: ScreenName) => void;
}

export function SettingsDeveloper({ navigate }: SettingsDeveloperProps): React.ReactElement {
  const { t } = useTranslation();
  const { developerMode, setDeveloperMode } = useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.developer.title')}</h1>
      <SettingsGroup title={t('settings.developer.devModeGroup')}>
        <SettingsRow
          label={t('settings.developer.enableDevMode')}
          desc={t('settings.developer.enableDevModeDesc')}
          control={<Switch on={developerMode} onChange={setDeveloperMode} label={t('settings.developer.enableDevMode')} />}
        />
        {developerMode && (
          <div style={{ padding: '8px 18px 10px', borderBottom: '1px solid var(--border)' }}>
            <span className="chip amber" style={{ fontSize: 11 }}>
              {t('settings.developer.warning')}
            </span>
          </div>
        )}
        {developerMode && (
          <SettingsRow
            label={t('settings.developer.pythonAgents')}
            desc={t('settings.developer.pythonAgentsEnabledDesc')}
            last
            control={
              <button className="btn sm" onClick={() => navigate('developer-agents')}>
                {t('common.open')}
              </button>
            }
          />
        )}
        {!developerMode && (
          <SettingsRow
            label={t('settings.developer.pythonAgents')}
            desc={t('settings.developer.pythonAgentsDisabledDesc')}
            last
            control={
              <button className="btn sm" disabled style={{ opacity: 0.4, cursor: 'not-allowed' }}>
                {t('common.open')}
              </button>
            }
          />
        )}
      </SettingsGroup>
    </div>
  );
}
