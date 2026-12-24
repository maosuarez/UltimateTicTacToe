'use client';

import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/ui';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';
import { useSettingsStore } from '@/stores/settingsStore';

export function SettingsA11y(): React.ReactElement {
  const { t } = useTranslation();
  const { reduceMotion, setReduceMotion } = useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.a11y.title')}</h1>
      <SettingsGroup title={t('settings.a11y.visualGroup')}>
        <SettingsRow
          label={t('settings.a11y.reduceMotion')}
          desc={t('settings.a11y.reduceMotionDesc')}
          last
          control={<Switch label={t('settings.a11y.reduceMotion')} on={reduceMotion} onChange={setReduceMotion} />}
        />
      </SettingsGroup>
    </div>
  );
}
