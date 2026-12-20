'use client';

// DesktopInstallBanner.tsx — web Home promotion of the desktop app
// (openspec/changes/web-desktop-install-promo): desktop-only features, a
// one-click download for the detected OS (latest GitHub release via
// /api/latest-release), a link to every platform, and a dismiss that is
// remembered in localStorage.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { detectPlatform, useLatestRelease } from '@/hooks/useLatestRelease';
import { useRecordDownload } from '@/hooks/useRecordDownload';
import { ALL_DOWNLOADS_HREF, PLATFORM_LABELS, downloadForPlatform } from '@/utils/desktopRelease';

export const DESKTOP_BANNER_DISMISSED_KEY = 'tricki_desktop_banner_dismissed';

const FEATURES: ReadonlyArray<{ icon: string; key: string }> = [
  { icon: 'sparkle', key: 'builder' },
  { icon: 'cpu', key: 'opponents' },
  { icon: 'bolt', key: 'offline' },
  { icon: 'trophy', key: 'tournaments' },
];

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DESKTOP_BANNER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(): void {
  try {
    window.localStorage.setItem(DESKTOP_BANNER_DISMISSED_KEY, '1');
  } catch {
    // Storage unavailable (private mode): hide for this visit only.
  }
}

export function DesktopInstallBanner(): React.ReactElement | null {
  const { t } = useTranslation();
  const { release, loading, error } = useLatestRelease();
  const recordDownload = useRecordDownload(release?.tagName ?? null);
  // Unknown until mounted: storage and the user agent only exist in the browser.
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const [platform, setPlatform] = useState<string | null>(null);

  useEffect(() => {
    setDismissed(readDismissed());
    setPlatform(detectPlatform());
  }, []);

  if (dismissed !== false) return null;

  const download = error === null ? downloadForPlatform(release, platform) : null;
  const osLabel = platform !== null ? (PLATFORM_LABELS[platform] ?? null) : null;

  const dismiss = (): void => {
    writeDismissed();
    setDismissed(true);
  };

  return (
    <section className="desktop-banner" aria-label={t('banner.label')}>
      <div className="desktop-banner-body">
        <div className="t-tag">{t('banner.label')}</div>
        <div className="t-h2">{t('banner.title')}</div>
        <div className="muted" style={{ fontSize: 13 }}>
          {t('banner.body')}
        </div>
        <ul className="desktop-banner-features" aria-label={t('banner.featuresLabel')}>
          {FEATURES.map((f) => (
            <li key={f.key} className="chip">
              <Icon name={f.icon} size={12} /> {t(`banner.features.${f.key}`)}
            </li>
          ))}
        </ul>
      </div>

      <div className="desktop-banner-actions">
        {osLabel !== null && (
          <span className="chip" data-testid="detected-platform">
            <Icon name="check" size={11} /> {t('banner.detected', { os: osLabel })}
          </span>
        )}
        {loading ? (
          <button type="button" className="btn primary" disabled>
            <Icon name="spinner" size={14} /> {t('banner.checking')}
          </button>
        ) : download !== null && release !== null ? (
          <a className="btn primary" href={download.url} onClick={() => recordDownload(download)}>
            <Icon name="download" size={14} /> {t('banner.downloadFor', { os: PLATFORM_LABELS[download.platform] ?? download.platform })}
            <span className="t-mono" style={{ opacity: 0.8, marginLeft: 6 }}>{t('common.version', { version: release.version })}</span>
          </a>
        ) : (
          <Link className="btn primary" href={ALL_DOWNLOADS_HREF}>
            <Icon name="download" size={14} /> {t('banner.downloadApp')}
          </Link>
        )}
        <Link className="btn ghost sm" href={ALL_DOWNLOADS_HREF}>
          {t('banner.allPlatforms')} <Icon name="chev-r" size={12} />
        </Link>
      </div>

      <button type="button" className="btn ghost sm desktop-banner-close" aria-label={t('banner.dismiss')} onClick={dismiss}>
        <Icon name="x" size={14} />
      </button>
    </section>
  );
}
