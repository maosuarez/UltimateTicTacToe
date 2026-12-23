'use client';

import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import type { Navigation } from '@/hooks/useNavigation';
import { NavFooter } from './NavFooter';
import { NavSections } from './NavSections';

interface NavDrawerProps {
  nav: Navigation;
  onClose: () => void;
  onSignOut: () => void;
}

/** Every section, in a sheet that rises from the phone tab bar. Closes on Escape, on navigation and on a tap outside. */
export function NavDrawer({ nav, onClose, onSignOut }: NavDrawerProps): React.ReactElement {
  const { t } = useTranslation();
  const ref = useDialogFocus<HTMLElement>(onClose);
  return (
    <div className="nav-drawer-backdrop" data-testid="nav-drawer-backdrop" onClick={onClose}>
      <nav ref={ref} className="nav-drawer" role="dialog" aria-modal="true" aria-label={t('nav.menu')} onClick={(e) => e.stopPropagation()}>
        <div className="nav-head">
          <div className="nav-brand">
            <span className="nav-brand-title">Ultimate</span>
            <span className="nav-brand-sub">Tic Tac Toe</span>
          </div>
          <div className="spacer" />
          <button className="btn icon ghost" onClick={onClose} aria-label={t('nav.closeMenu')}>
            <Icon name="x" size={14} />
          </button>
        </div>
        <NavSections nav={nav} showFriends={false} onNavigate={onClose} />
        <div className="nav-spacer" />
        <NavFooter displayName={nav.displayName} eloLine={nav.eloLine} onNavigate={onClose} onSignOut={onSignOut} />
      </nav>
    </div>
  );
}
