'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';

export function SettingsPrivacy({ canDelete = false }: { canDelete?: boolean }): React.ReactElement {
  const { t } = useTranslation();
  return (
    <SettingsGroup title={t('settings.account.privacy')}>
      <SettingsRow
        label={t('pageTitle.privacy')}
        desc={t('settings.account.privacyDesc')}
        last={!canDelete}
        control={<Link href="/privacy" className="btn sm">{t('settings.account.read')}</Link>}
      />
      {canDelete && (
        <SettingsRow
          label={t('pageTitle.deleteAccount')}
          desc={t('settings.account.deleteDesc')}
          last
          control={<Link href="/delete-account" className="btn sm danger">{t('pageTitle.deleteAccount')}</Link>}
        />
      )}
    </SettingsGroup>
  );
}
