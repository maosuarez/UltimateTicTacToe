import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useUpdaterStore } from '@/stores/updaterStore';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';

export function SettingsApplication(): React.ReactElement {
  const { t } = useTranslation();
  const { status, currentVersion, latestVersion, notes, progress, error, checkForUpdate, installUpdate, loadCurrentVersion } =
    useUpdaterStore();

  // Reuse the startup check's result; only check when nothing has been checked yet.
  React.useEffect(() => {
    void loadCurrentVersion();
    if (useUpdaterStore.getState().status === 'idle') void checkForUpdate();
  }, [loadCurrentVersion, checkForUpdate]);

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.application.title')}</h1>
      <SettingsGroup title={t('settings.application.version')}>
        <SettingsRow
          label={t('settings.application.installedVersion')}
          desc={currentVersion ? t('common.version', { version: currentVersion }) : t('settings.application.reading')}
          control={
            status === 'checking' || status === 'idle' ? (
              <span className="chip"><Icon name="spinner" size={11} /> {t('settings.application.checking')}</span>
            ) : status === 'up-to-date' ? (
              <span className="chip green"><Icon name="check" size={11} /> {t('settings.application.upToDate')}</span>
            ) : status === 'available' ? (
              <span className="chip blue">{t('settings.application.updateAvailable', { version: latestVersion })}</span>
            ) : status === 'downloading' ? (
              <span className="chip blue">{t('settings.application.downloading')}{progress !== null ? ` · ${progress}%` : '…'}</span>
            ) : status === 'ready' ? (
              <span className="chip green">{t('settings.application.restarting')}</span>
            ) : (
              <span className="chip red">{t('settings.application.checkFailed')}</span>
            )
          }
        />
        {status === 'available' && (
          <SettingsRow
            label={t('settings.application.updateTo', { version: latestVersion })}
            desc={notes ?? t('settings.application.newVersionReady')}
            last
            control={
              <button className="btn sm primary" onClick={() => void installUpdate()}>
                <Icon name="download" size={13} /> {t('settings.application.installAndRestart')}
              </button>
            }
          />
        )}
        {status === 'downloading' && (
          <div style={{ padding: '0 18px 14px' }}>
            <div style={{ height: 6, background: 'var(--surface-2)', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{
                width: `${progress ?? 0}%`, height: '100%', background: 'var(--blue)',
                borderRadius: 3, transition: 'width 200ms ease',
              }} />
            </div>
          </div>
        )}
        {(status === 'up-to-date' || status === 'error') && (
          <SettingsRow
            label={t('settings.application.checkForUpdates')}
            desc={error !== null ? t(error) : t('settings.application.runningLatest')}
            last
            control={
              <button className="btn sm" onClick={() => void checkForUpdate()}>
                {t('settings.application.checkAgain')}
              </button>
            }
          />
        )}
      </SettingsGroup>
    </div>
  );
}
