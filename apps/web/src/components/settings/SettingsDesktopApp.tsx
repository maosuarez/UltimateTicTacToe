'use client';

import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';
import { useLatestRelease, detectPlatform } from '@/hooks/useLatestRelease';
import { useRecordDownload } from '@/hooks/useRecordDownload';
import { useFormat } from '@/hooks/useFormat';
import { PLATFORM_LABELS } from '@/utils/desktopRelease';

export function SettingsDesktopApp(): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { release, loading, error } = useLatestRelease();
  const recordDownload = useRecordDownload(release?.tagName ?? null);
  const platform = detectPlatform();

  const primary = release?.downloads.find((d) => d.platform === platform);
  const others = release?.downloads.filter((d) => d.platform !== platform) ?? [];

  return (
    <SettingsGroup title={t('settings.application.desktopApp')}>
      {loading && (
        <SettingsRow label={t('settings.application.latestVersion')} desc={t('settings.application.checking')} last control={<span className="chip">…</span>} />
      )}
      {error && !loading && (
        <SettingsRow
          label={t('settings.application.latestVersion')}
          desc={t('settings.application.releaseUnreachable')}
          last
          control={<span className="chip red">{t('common.error')}</span>}
        />
      )}
      {release && !loading && !error && (
        <>
          <SettingsRow
            label={t('settings.application.latestVersion')}
            desc={t('settings.application.releaseDesc', { version: release.version, date: format.date(release.publishedAt) })}
            control={<span className="chip green">{t('settings.application.available')}</span>}
          />
          {primary && (
            <SettingsRow
              label={t('settings.application.downloadFor', { os: PLATFORM_LABELS[primary.platform] ?? primary.platform })}
              desc={`${primary.name} · ${format.megabytes(primary.size)}`}
              control={
                <a className="btn sm primary" href={primary.url} onClick={() => recordDownload(primary)}>
                  <Icon name="download" size={13} /> {t('common.download')}
                </a>
              }
            />
          )}
          {others.map((d, i) => (
            <SettingsRow
              key={d.name}
              label={`${PLATFORM_LABELS[d.platform] ?? d.platform}`}
              desc={`${d.name} · ${format.megabytes(d.size)}`}
              last={i === others.length - 1}
              control={
                <a className="btn sm ghost" href={d.url} onClick={() => recordDownload(d)}>
                  <Icon name="download" size={13} /> {t('common.download')}
                </a>
              }
            />
          ))}
        </>
      )}
    </SettingsGroup>
  );
}
