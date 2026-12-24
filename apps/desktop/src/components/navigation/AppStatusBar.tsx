import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { getVersion } from '@tauri-apps/api/app';
import { version as packageVersion } from '../../../package.json';
import { useUserStore } from '@/stores/userStore';
import { Icon, Kbd } from '@/components/ui';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { StatusBarConnection } from './StatusBarConnection';

interface AppStatusBarProps {
  /** Null while loading. */
  historyCount: number | null;
  shortcutsOpen: boolean;
  onToggleShortcuts: () => void;
}

export const AppStatusBar: FC<AppStatusBarProps> = ({ historyCount, shortcutsOpen, onToggleShortcuts }) => {
  const { t } = useTranslation();
  const { session, isGuest } = useCurrentUser();
  const profile = useUserStore((s) => s.profile);
  const [appVersion, setAppVersion] = useState<string>(packageVersion);

  useEffect(() => {
    // Outside Tauri (browser dev/tests) the IPC call rejects; keep the package.json version.
    void getVersion()
      .then((ver) => { if (ver) setAppVersion(ver); })
      .catch(() => {});
  }, []);

  return (
    <footer className="statusbar">
      <StatusBarConnection signedIn={!!session && !isGuest} guest={isGuest} />
      <div className="spacer" />
      <div className="pill">
        <span>{historyCount === null ? '...' : t('history.count', { count: historyCount })}</span>
      </div>
      <div className="pill">
        <span>ELO {profile?.rating ?? '—'}</span>
      </div>
      <button
        type="button"
        className="pill"
        onClick={onToggleShortcuts}
        aria-expanded={shortcutsOpen}
        style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer' }}
      >
        <Icon name="kbd" size={11} />
        <Kbd>?</Kbd>
        <span style={{ marginLeft: 4 }}>{t('shortcuts.pill')}</span>
      </button>
      <div className="pill">
        <span>{t('common.version', { version: appVersion })}</span>
      </div>
    </footer>
  );
};
