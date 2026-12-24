'use client';

import { useTranslation } from 'react-i18next';
import { detectMobileOs } from '@/utils/platform';
import { SettingsMobileApp } from './SettingsMobileApp';
import { SettingsDesktopApp } from './SettingsDesktopApp';

export function SettingsApplication(): React.ReactElement {
  const { t } = useTranslation();
  const mobileOs = detectMobileOs();
  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.application.title')}</h1>
      {mobileOs === null ? <SettingsDesktopApp /> : <SettingsMobileApp os={mobileOs} />}
    </div>
  );
}
