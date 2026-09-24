'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { buildSampleGame } from '@ultimate-tricki/game-core';
import { Icon, Avatar } from '@/components/ui';
import { MetaBoard } from '@/components/game/MetaBoard';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useFriends } from '@/hooks/useFriends';
import { useAchievements } from '@/hooks/useAchievements';
import { useReplays } from '@/hooks/useReplays';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { visibleGameNavHrefs } from '@/utils/gameNav';

const SAMPLE_GAME = buildSampleGame();

// Matches apps/desktop/src/App.tsx's NAV / NAV_SUB_BASE taxonomy exactly.
// Labels resolve through nav.* translation keys at render time (see below).
const NAV_PRIMARY = [
  { href: '/', icon: 'home', key: 'nav.home' },
  { href: '/play', icon: 'play', key: 'nav.play' },
  { href: '/create', icon: 'plus', key: 'nav.createGame' },
  { href: '/join', icon: 'users', key: 'nav.joinGame' },
  { href: '/lobby', icon: 'chat', key: 'nav.lobby' },
] as const;

const NAV_ACCOUNT = [
  { href: '/achievements', icon: 'trophy', key: 'nav.achievements' },
  { href: '/ranking', icon: 'medal', key: 'nav.ranking' },
  { href: '/friends', icon: 'users', key: 'nav.friends' },
  { href: '/replays', icon: 'replay', key: 'nav.replays' },
] as const;

export function Sidebar(): React.ReactElement {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [showSignOutDialog, setShowSignOutDialog] = useState(false);
  const { session, isGuest, guestName, signOut } = useAuthSession();
  const { profile } = useCurrentUser();
  const { friends, loading: friendsLoading } = useFriends();
  const { unlocked, total, loading: achievementsLoading } = useAchievements();
  const { replays, loading: replaysLoading } = useReplays();
  const isGameActive = useGameStore((s) => s.isActive);
  const gameWinner = useGameStore((s) => s.gameWinner);
  const roomCode = useNetworkStore((s) => s.roomCode);
  const phase = useNetworkStore((s) => s.phase);
  const visibleNavHrefs = visibleGameNavHrefs(isGameActive, gameWinner, roomCode, phase, pathname);
  const navPrimary = NAV_PRIMARY.filter((n) => n.href === '/' || visibleNavHrefs.has(n.href));

  const displayName = isGuest
    ? guestName ?? t('auth.guest')
    : session
      ? profile?.username ?? session.email.split('@')[0]
      : t('auth.guest');
  const eloLine = isGuest
    ? t('settings.account.guestMode')
    : session
      ? profile ? `${profile.rating} · ELO` : '…'
      : t('nav.notSignedIn');

  const badgeFor = (href: string): string | number | undefined => {
    if (href === '/friends') {
      if (friendsLoading) return '…';
      const onlineCount = friends.filter((f) => f.onlineStatus === 'online').length;
      return onlineCount > 0 ? `${onlineCount} online` : undefined;
    }
    if (href === '/achievements') {
      if (achievementsLoading) return '…';
      return total > 0 ? `${unlocked} / ${total}` : undefined;
    }
    if (href === '/replays') {
      if (replaysLoading) return '…';
      return replays.length > 0 ? replays.length : undefined;
    }
    return undefined;
  };

  const handleSignOut = async (): Promise<void> => {
    await signOut();
    setShowSignOutDialog(false);
    router.push('/');
  };

  return (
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

      <div className="nav-sep" />

      <div className="nav-section">
        {open && <div className="nav-label">{t('nav.gameSection')}</div>}
        {navPrimary.map((n) => {
          const label = t(n.key);
          return (
            <Link key={n.href} href={n.href} className={`nav-item${pathname === n.href ? ' active' : ''}`} title={label}>
              <Icon name={n.icon} size={16} className="nav-icon" />
              <span className="nav-text">{label}</span>
            </Link>
          );
        })}
      </div>

      <div className="nav-sep" />

      <div className="nav-section">
        {open && <div className="nav-label">{t('nav.accountSection')}</div>}
        {NAV_ACCOUNT.map((n) => {
          const badge = badgeFor(n.href);
          const label = t(n.key);
          return (
            <Link key={n.href} href={n.href} className={`nav-item${pathname === n.href ? ' active' : ''}`} title={label}>
              <Icon name={n.icon} size={16} className="nav-icon" />
              <span className="nav-text">{label}</span>
              {badge !== undefined && <span className="nav-count">{badge}</span>}
            </Link>
          );
        })}
      </div>

      {open && (
        <div className="nav-section">
          <div className="nav-label">
            <span>{t('nav.friendsSection')}</span>
            <Link href="/friends" className="btn icon ghost" style={{ width: 18, height: 18, padding: 0 }} title={t('nav.addFriend')}>
              <Icon name="plus" size={12} />
            </Link>
          </div>
          {friendsLoading ? (
            <div style={{ padding: 'var(--density-item-py) 10px', color: 'var(--text-3)', fontSize: 11.5 }}>{t('common.loading')}</div>
          ) : friends.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 'var(--density-pad) 8px', gap: 6, color: 'var(--text-3)' }}>
              <span className="anim-mosquito" style={{ fontSize: 22 }} title={t('nav.noFriendsOnline')}>
                🦟
              </span>
              <span style={{ fontSize: 10.5, textAlign: 'center', lineHeight: 1.3 }}>{t('nav.noFriendsOnline')}</span>
            </div>
          ) : (
            <>
              {friends.slice(0, 3).map((f) => (
                <div key={f.friendship.id} className="nav-item" style={{ cursor: 'default' }}>
                  <Avatar name={f.profile.username} size={22} status={f.onlineStatus} />
                  <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {f.profile.username}
                    </div>
                    <div className="t-cap" style={{ fontSize: 10.5 }}>{f.statusText}</div>
                  </div>
                </div>
              ))}
              {friends.length > 3 && (
                <Link href="/friends" className="nav-item" style={{ color: 'var(--text-3)', fontSize: 11.5 }}>
                  <Icon name="users" size={12} />
                  <span>{t('nav.viewMore', { count: friends.length - 3 })}</span>
                </Link>
              )}
            </>
          )}
        </div>
      )}

      <div className="nav-spacer" />

      <div className="nav-footer">
        <div className="nav-avatar">{displayName[0]?.toUpperCase() ?? '?'}</div>
        {open && (
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="nm">{displayName}</div>
            <div className="el">{eloLine}</div>
          </div>
        )}
        {open && (
          <>
            <Link href="/settings" className="btn icon ghost" title={t('nav.settings')}>
              <Icon name="settings" size={14} />
            </Link>
            <button className="btn icon ghost" onClick={() => setShowSignOutDialog(true)} title={t('nav.signOut')}>
              <Icon name="log-out" size={14} />
            </button>
          </>
        )}
      </div>

      {showSignOutDialog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--overlay)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setShowSignOutDialog(false)}
        >
          <div
            style={{
              width: 320,
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              padding: 24,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8 }}>{t('nav.signOutConfirmTitle')}</div>
            <div className="t-cap" style={{ marginBottom: 18 }}>
              {t('nav.signOutConfirmBody')}
            </div>
            <div className="row" style={{ gap: 10 }}>
              <button className="btn ghost" style={{ flex: 1 }} onClick={() => setShowSignOutDialog(false)}>{t('common.cancel')}</button>
              <button className="btn danger" style={{ flex: 1 }} onClick={() => void handleSignOut()}>{t('nav.signOut')}</button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
