'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { AccountAvatar, Icon } from '@/components/ui';
import { useUserStore } from '@/stores/userStore';

interface NavFooterProps {
  displayName: string;
  eloLine: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  onSignOut: () => void;
}

export function NavFooter({ displayName, eloLine, collapsed = false, onNavigate, onSignOut }: NavFooterProps): React.ReactElement {
  const { t } = useTranslation();
  const userId = useUserStore((s) => s.session?.userId);
  return (
    <div className="nav-footer">
      <AccountAvatar name={displayName} userId={userId} size={32} status="online" />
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
