import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../ui';
import { useUserStore } from '@/stores/userStore';

interface NavFooterProps {
  initial: string;
  name: string;
  subtitle: string;
  expanded: boolean;
  onSettings: () => void;
}

export function NavFooter({ initial, name, subtitle, expanded, onSettings }: NavFooterProps): React.ReactElement {
  const { t } = useTranslation();
  const requestSignOut = useUserStore((s) => s.requestSignOut);

  return (
    <div className="nav-footer">
      <div className="nav-avatar">{initial}</div>
      {expanded && (
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="nm">{name}</div>
          <div className="el">{subtitle}</div>
        </div>
      )}
      {expanded && (
        <>
          <button className="btn icon ghost" onClick={onSettings} title={t('nav.settings')}>
            <Icon name="settings" size={14} />
          </button>
          <button className="btn icon ghost" onClick={requestSignOut} title={t('nav.signOut')}>
            <Icon name="log-out" size={14} />
          </button>
        </>
      )}
    </div>
  );
}
