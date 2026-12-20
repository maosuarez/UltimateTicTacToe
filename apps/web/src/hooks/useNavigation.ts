// useNavigation.ts — Items, badges and player identity shown by every form of
// the web navigation (sidebar, phone top bar and drawer).

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAchievements } from '@/hooks/useAchievements';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useFriends } from '@/hooks/useFriends';
import { usePlayerName } from '@/hooks/usePlayerName';
import { useReplays } from '@/hooks/useReplays';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import type { ErrorKey } from '@/utils/errorMessage';
import type { FriendWithStatus } from '@/types/friends.types';
import { visibleGameNavHrefs } from '@/utils/gameNav';

// Same taxonomy as desktop. Labels are nav.* translation keys.
const NAV_GAME = [
  { href: '/', icon: 'home', key: 'nav.home' },
  { href: '/play', icon: 'play', key: 'nav.play' },
  { href: '/create', icon: 'plus', key: 'nav.createGame' },
  { href: '/join', icon: 'users', key: 'nav.joinGame' },
  { href: '/lobby', icon: 'chat', key: 'nav.lobby' },
] as const;

const NAV_ACCOUNT = [
  { href: '/profile', icon: 'user', key: 'nav.profile' },
  { href: '/history', icon: 'history', key: 'nav.history' },
  { href: '/achievements', icon: 'trophy', key: 'nav.achievements' },
  { href: '/ranking', icon: 'medal', key: 'nav.ranking' },
  { href: '/friends', icon: 'users', key: 'nav.friends' },
  { href: '/replays', icon: 'replay', key: 'nav.replays' },
] as const;

export interface NavItem {
  href: string;
  icon: string;
  label: string;
  active: boolean;
  badge?: string | number;
}

export interface Navigation {
  gameItems: NavItem[];
  accountItems: NavItem[];
  friends: FriendWithStatus[];
  friendsLoading: boolean;
  friendsError: ErrorKey | null;
  refreshFriends: () => void;
  displayName: string;
  eloLine: string;
}

export function useNavigation(): Navigation {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { session, isGuest } = useAuthSession();
  const { profile } = useCurrentUser();
  const { friends, loading: friendsLoading, error: friendsError, refresh: refreshFriends } = useFriends();
  const { unlocked, total, loading: achievementsLoading } = useAchievements();
  const { replays, loading: replaysLoading } = useReplays();
  const isGameActive = useGameStore((s) => s.isActive);
  const gameWinner = useGameStore((s) => s.gameWinner);
  const roomCode = useNetworkStore((s) => s.roomCode);
  const phase = useNetworkStore((s) => s.phase);
  const displayName = usePlayerName();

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
  const toItem = ({ href, icon, key }: { href: string; icon: string; key: string }): NavItem =>
    ({ href, icon, label: t(key), active: pathname === href, badge: badgeFor(href) });

  const visibleHrefs = visibleGameNavHrefs(isGameActive, gameWinner, roomCode, phase, pathname);
  const signedInLine = profile ? `${profile.rating} · ELO` : '…';
  return {
    gameItems: NAV_GAME.filter((n) => n.href === '/' || visibleHrefs.has(n.href)).map(toItem),
    accountItems: NAV_ACCOUNT.map(toItem),
    friends,
    friendsLoading,
    friendsError,
    refreshFriends,
    displayName,
    eloLine: isGuest ? t('settings.account.guestMode') : session ? signedInLine : t('nav.notSignedIn'),
  };
}
