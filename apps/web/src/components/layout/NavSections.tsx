'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import type { NavItem, Navigation } from '@/hooks/useNavigation';
import { NavFriends } from './NavFriends';

interface NavSectionsProps {
  nav: Navigation;
  /** Only icons, as in the collapsed sidebar. */
  collapsed?: boolean;
  /** The list of friends, besides the link to their page. */
  showFriends?: boolean;
  onNavigate?: () => void;
}

function Section({ title, items, onNavigate }: { title?: string; items: NavItem[]; onNavigate?: () => void }): React.ReactElement {
  return (
    <div className="nav-section">
      {title && <div className="nav-label">{title}</div>}
      {items.map((n) => (
        <Link key={n.href} href={n.href} className={`nav-item${n.active ? ' active' : ''}`} title={n.label} onClick={onNavigate}>
          <Icon name={n.icon} size={16} className="nav-icon" />
          <span className="nav-text">{n.label}</span>
          {n.badge !== undefined && <span className="nav-count">{n.badge}</span>}
        </Link>
      ))}
    </div>
  );
}

/** Game and Account are the same in the sidebar and in the phone menu. */
export function NavSections({ nav, collapsed = false, showFriends = !collapsed, onNavigate }: NavSectionsProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <>
      <div className="nav-sep" />
      <Section title={collapsed ? undefined : t('nav.gameSection')} items={nav.gameItems} onNavigate={onNavigate} />
      <div className="nav-sep" />
      <Section title={collapsed ? undefined : t('nav.accountSection')} items={nav.accountItems} onNavigate={onNavigate} />
      {showFriends && <NavFriends friends={nav.friends} loading={nav.friendsLoading} error={nav.friendsError} onRetry={nav.refreshFriends} onNavigate={onNavigate} />}
    </>
  );
}
