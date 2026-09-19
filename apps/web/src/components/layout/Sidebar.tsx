'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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

const SAMPLE_GAME = buildSampleGame();

// Matches apps/desktop/src/App.tsx's NAV / NAV_SUB_BASE taxonomy exactly.
const NAV_PRIMARY = [
  { href: '/', icon: 'home', label: 'Home' },
  { href: '/play', icon: 'play', label: 'Play' },
  { href: '/create', icon: 'plus', label: 'Create Game' },
  { href: '/join', icon: 'users', label: 'Join Game' },
  { href: '/lobby', icon: 'chat', label: 'Current Lobby' },
] as const;

const NAV_ACCOUNT = [
  { href: '/achievements', icon: 'trophy', label: 'Achievements' },
  { href: '/ranking', icon: 'medal', label: 'Global Ranking' },
  { href: '/friends', icon: 'users', label: 'Friends' },
  { href: '/replays', icon: 'replay', label: 'Saved Replays' },
] as const;

// Which of the optional game-nav items (Play / Create / Join / Current
// Lobby) should be visible given where the player currently is. Home is
// always shown separately and isn't covered by this. Match-ended is checked
// first because isActive intentionally stays true after a match ends.
function visibleGameNavHrefs(isActive: boolean, gameWinner: unknown, roomCode: string | null, phase: string): Set<string> {
  if (gameWinner !== null) return new Set(['/play', '/create', '/join', '/lobby']);
  if (isActive) return new Set(['/play']);
  if (roomCode !== null && phase === 'lobby') return new Set(['/lobby']);
  return new Set(['/create', '/join']);
}

export function Sidebar(): React.ReactElement {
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
  const visibleNavHrefs = visibleGameNavHrefs(isGameActive, gameWinner, roomCode, phase);
  const navPrimary = NAV_PRIMARY.filter((n) => n.href === '/' || visibleNavHrefs.has(n.href));

  const displayName = isGuest
    ? guestName ?? 'Guest'
    : session
      ? profile?.displayName ?? session.email.split('@')[0]
      : 'Guest';
  const eloLine = isGuest
    ? 'Guest Mode'
    : session
      ? profile ? `${profile.rating} · ELO` : '…'
      : 'Not signed in';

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
          title={open ? 'Collapse sidebar' : 'Expand sidebar'}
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
        {open && <div className="nav-label">Game</div>}
        {navPrimary.map((n) => (
          <Link key={n.href} href={n.href} className={`nav-item${pathname === n.href ? ' active' : ''}`} title={n.label}>
            <Icon name={n.icon} size={16} className="nav-icon" />
            <span className="nav-text">{n.label}</span>
          </Link>
        ))}
      </div>

      <div className="nav-sep" />

      <div className="nav-section">
        {open && <div className="nav-label">Account</div>}
        {NAV_ACCOUNT.map((n) => {
          const badge = badgeFor(n.href);
          return (
            <Link key={n.href} href={n.href} className={`nav-item${pathname === n.href ? ' active' : ''}`} title={n.label}>
              <Icon name={n.icon} size={16} className="nav-icon" />
              <span className="nav-text">{n.label}</span>
              {badge !== undefined && <span className="nav-count">{badge}</span>}
            </Link>
          );
        })}
      </div>

      {open && (
        <div className="nav-section">
          <div className="nav-label">
            <span>Friends</span>
            <Link href="/friends" className="btn icon ghost" style={{ width: 18, height: 18, padding: 0 }} title="Add friend">
              <Icon name="plus" size={12} />
            </Link>
          </div>
          {friendsLoading ? (
            <div style={{ padding: '8px 10px', color: 'var(--text-3)', fontSize: 11.5 }}>Loading…</div>
          ) : friends.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 8px', gap: 6, color: 'var(--text-3)' }}>
              <span style={{ fontSize: 22, display: 'inline-block', animation: 'mosquito-fly 3s ease-in-out infinite' }} title="No friends online">
                🦟
              </span>
              <span style={{ fontSize: 10.5, textAlign: 'center', lineHeight: 1.3 }}>No friends online</span>
            </div>
          ) : (
            <>
              {friends.slice(0, 3).map((f) => (
                <div key={f.friendship.id} className="nav-item" style={{ padding: '6px 10px', cursor: 'default' }}>
                  <Avatar name={f.profile.displayName ?? f.profile.username} size={22} status={f.onlineStatus} />
                  <div style={{ minWidth: 0, lineHeight: 1.2 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {f.profile.displayName ?? f.profile.username}
                    </div>
                    <div className="t-cap" style={{ fontSize: 10.5 }}>{f.statusText}</div>
                  </div>
                </div>
              ))}
              {friends.length > 3 && (
                <Link href="/friends" className="nav-item" style={{ padding: '5px 10px', color: 'var(--text-3)', fontSize: 11.5 }}>
                  <Icon name="users" size={12} />
                  <span>View more ({friends.length - 3} more)</span>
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
            <Link href="/settings" className="btn icon ghost" title="Settings">
              <Icon name="settings" size={14} />
            </Link>
            <button className="btn icon ghost" onClick={() => setShowSignOutDialog(true)} title="Sign out">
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
            background: 'rgba(0,0,0,0.6)',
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
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8 }}>Sign out?</div>
            <div className="t-cap" style={{ marginBottom: 18 }}>
              You&apos;ll need to sign in again to access your account and match history.
            </div>
            <div className="row" style={{ gap: 10 }}>
              <button className="btn ghost" style={{ flex: 1 }} onClick={() => setShowSignOutDialog(false)}>Cancel</button>
              <button className="btn danger" style={{ flex: 1 }} onClick={() => void handleSignOut()}>Sign Out</button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
