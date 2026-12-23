import React from 'react';
import { useTranslation } from 'react-i18next';
import { AccountAvatar, Icon } from '../ui';
import { useUserStore } from '@/stores/userStore';

interface NavFooterProps {
  name: string;
  subtitle: string;
  expanded: boolean;
  onSettings: () => void;
}

export function NavFooter({ name, subtitle, expanded, onSettings }: NavFooterProps): React.ReactElement {
  const { t } = useTranslation();
  const userId = useUserStore((s) => s.session?.userId);
  const requestSignOut = useUserStore((s) => s.requestSignOut);

  return (
    <div className="nav-footer">
      <AccountAvatar name={name} userId={userId} size={32} />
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
