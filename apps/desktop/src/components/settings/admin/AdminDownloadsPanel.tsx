import React from 'react';
import { useTranslation } from 'react-i18next';
import type { DownloadPlatform, GithubReleaseDownloads } from '@ultimate-tricki/types';
import { AdminCountTable, AdminErrorNotice } from '@/components/settings/admin/AdminCountTable';
import { useAdminDownloads } from '@/hooks/useAdminDownloads';

const PLATFORMS: ReadonlyArray<DownloadPlatform> = ['windows', 'macos', 'linux'];

const ReleaseRow: React.FC<{ release: GithubReleaseDownloads }> = ({ release }) => (
  <>
    <tr>
      <td style={{ fontWeight: 600 }}>{release.name}</td>
      <td className="num t-mono" style={{ fontWeight: 600 }}>{release.total}</td>
    </tr>
    {release.assets.map((a) => (
      <tr key={a.name}>
        <td className="t-cap" style={{ paddingLeft: 28 }}>{a.name}</td>
        <td className="num t-mono t-cap">{a.downloads}</td>
      </tr>
    ))}
  </>
);

/** Admin → Downloads: recorded web download clicks and GitHub release download counts. */
export const AdminDownloadsPanel: React.FC = () => {
  const { t } = useTranslation();
  const { clicks, github, githubTotal, githubUnavailable, loading, error, refresh } = useAdminDownloads();

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <div className="t-h3">{t('settings.admin.downloads.clicksTitle')}</div>
        <button className="btn sm" onClick={refresh} disabled={loading}>{t('settings.admin.refresh')}</button>
      </div>
      <div className="t-cap" style={{ marginBottom: 10 }}>{t('settings.admin.downloads.clicksDesc')}</div>
      {error && <AdminErrorNotice error={error} />}
      {loading && !clicks && <div className="t-cap">{t('common.loading')}</div>}
      {clicks && (
        <div className="card" style={{ overflow: 'hidden', marginBottom: 24 }}>
          <AdminCountTable
            labelHeader={t('settings.admin.downloads.platform')}
            rows={[
              { key: 'all', label: t('settings.admin.downloads.allPlatforms'), count: { total: clicks.total, last30d: clicks.last30d } },
              ...PLATFORMS.map((p) => ({ key: p, label: t(`settings.admin.downloads.platforms.${p}`), count: clicks.byPlatform[p] })),
            ]}
          />
        </div>
      )}

      <div className="t-h3" style={{ marginBottom: 12 }}>{t('settings.admin.downloads.githubTitle')}</div>
      {githubUnavailable && (
        <div className="chip amber" data-testid="github-unavailable">{t('settings.admin.downloads.githubUnavailable')}</div>
      )}
      {github && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('settings.admin.downloads.release')}</th>
                <th className="num">{t('settings.admin.downloads.downloads')}</th>
              </tr>
            </thead>
            <tbody>
              {github.length === 0 && (
                <tr><td colSpan={2} className="t-cap">{t('settings.admin.downloads.noReleases')}</td></tr>
              )}
              {github.map((r) => <ReleaseRow key={r.tag} release={r} />)}
              <tr data-testid="github-total">
                <td style={{ fontWeight: 700 }}>{t('settings.admin.downloads.allReleases')}</td>
                <td className="num t-mono" style={{ fontWeight: 700 }}>{githubTotal ?? 0}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
