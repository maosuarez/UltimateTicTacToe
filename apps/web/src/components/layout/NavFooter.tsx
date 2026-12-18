'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';

interface NavFooterProps {
  displayName: string;
  eloLine: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  onSignOut: () => void;
}

export function NavFooter({ displayName, eloLine, collapsed = false, onNavigate, onSignOut }: NavFooterProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="nav-footer">
      <div className="nav-avatar">{displayName[0]?.toUpperCase() ?? '?'}</div>
      {!collapsed && (
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="nm ellipsis">{displayName}</div>
          <div className="el">{eloLine}</div>
        </div>
      )}
      <Link href="/settings" className="btn icon ghost" title={t('nav.settings')} aria-label={t('nav.settings')} onClick={onNavigate}>
        <Icon name="settings" size={14} />
      </Link>
      <button className="btn icon ghost" onClick={onSignOut} title={t('nav.signOut')} aria-label={t('nav.signOut')}>
        <Icon name="log-out" size={14} />
      </button>
    </div>
  );
}
