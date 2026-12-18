'use client';

// Navigation of the app shell: a collapsible sidebar from 768px up, and a top
// bar with a drawer below that (globals.css decides which one shows).

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { buildSampleGame } from '@ultimate-tricki/game-core';
import { MetaBoard } from '@/components/game/MetaBoard';
import { Icon } from '@/components/ui';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useNavigation } from '@/hooks/useNavigation';
import { NavDrawer } from './NavDrawer';
import { NavFooter } from './NavFooter';
import { NavSections } from './NavSections';
import { SignOutDialog } from './SignOutDialog';

const SAMPLE_GAME = buildSampleGame();

export function Sidebar(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const nav = useNavigation();
  const { signOut } = useAuthSession();
  const [open, setOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showSignOutDialog, setShowSignOutDialog] = useState(false);

  useEffect(() => setDrawerOpen(false), [pathname]);

  const handleSignOut = async (): Promise<void> => {
    await signOut();
    setShowSignOutDialog(false);
    router.push('/');
  };

  return (
    <>
      <header className="nav-topbar">
        <button className="btn icon ghost" onClick={() => setDrawerOpen(true)} aria-label={t('nav.openMenu')} aria-expanded={drawerOpen}>
          <Icon name="menu" size={18} />
        </button>
        <MetaBoard game={SAMPLE_GAME} size={26} blueColor="var(--blue)" redColor="var(--red)" />
        <span className="nav-brand-title">Ultimate Tic Tac Toe</span>
      </header>

      <nav className={`nav-panel${open ? '' : ' is-collapsed'}`}>
        <div className="nav-head">
          <button
            className="nav-toggle"
            onClick={() => setOpen((v) => !v)}
            title={open ? t('nav.collapseSidebar') : t('nav.expandSidebar')}
          >
            <span className="nav-toggle-board">
              <MetaBoard game={SAMPLE_GAME} size={34} blueColor="var(--blue)" redColor="var(--red)" />
            </span>
            <span className="nav-toggle-icon">
              <Icon name={open ? 'panels-left' : 'panels-right'} size={18} />
            </span>
          </button>
          {open && (
            <div className="nav-brand">
              <span className="nav-brand-title">Ultimate</span>
              <span className="nav-brand-sub">Tic Tac Toe</span>
            </div>
          )}
        </div>
        <NavSections nav={nav} collapsed={!open} />
        <div className="nav-spacer" />
        <NavFooter displayName={nav.displayName} eloLine={nav.eloLine} collapsed={!open} onSignOut={() => setShowSignOutDialog(true)} />
      </nav>

      {drawerOpen && (
        <NavDrawer
          nav={nav}
          onClose={() => setDrawerOpen(false)}
          onSignOut={() => { setDrawerOpen(false); setShowSignOutDialog(true); }}
        />
      )}
      {showSignOutDialog && (
        <SignOutDialog onCancel={() => setShowSignOutDialog(false)} onConfirm={() => void handleSignOut()} />
      )}
    </>
  );
}
