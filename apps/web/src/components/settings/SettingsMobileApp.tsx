'use client';

import { useTranslation } from 'react-i18next';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';
import { AndroidBetaButton } from '@/components/home/AndroidBetaButton';
import { type MobileOs } from '@/utils/platform';

/** Phones cannot install the desktop app: Android gets the closed test, and iOS has no app. */
export function SettingsMobileApp({ os }: { os: MobileOs }): React.ReactElement {
  const { t } = useTranslation();
  return (
    <SettingsGroup title={t('settings.application.mobileApp')}>
      {os === 'android' ? (
        <SettingsRow
          label={t('androidApp.title')}
          desc={t('androidApp.body')}
          last
          control={<AndroidBetaButton />}
        />
      ) : (
        <SettingsRow label={t('settings.application.noIos')} desc={t('settings.application.noIosDesc')} last control={null} />
      )}
    </SettingsGroup>
  );
}
