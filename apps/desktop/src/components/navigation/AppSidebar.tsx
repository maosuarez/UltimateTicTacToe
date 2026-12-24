import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { buildSampleGame } from '@ultimate-tricki/game-core';
import type { ScreenName } from '@ultimate-tricki/types';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useSettingsStore } from '@/stores/settingsStore';
import { MetaBoard } from '@/components/game/MetaBoard';
import { Icon } from '@/components/ui';
import { useDeveloperMode } from '@/config/features';
import { useAchievements } from '@/hooks/useAchievements';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useFriends } from '@/hooks/useFriends';
import { visibleGameNavKeys } from '@/utils/gameNav';
import { AppNavItem } from './AppNavItem';
import { ACCOUNT_ITEMS, DEVELOPER_ITEM, GAME_ITEMS } from './navEntries';
import { NavFooter } from './NavFooter';
import { NavFriends } from './NavFriends';

const SAMPLE_GAME = buildSampleGame();

interface AppSidebarProps {
  screen: ScreenName;
  expanded: boolean;
  onToggle: () => void;
  /** False while the profile on screen is somebody else's. */
  ownProfile: boolean;
  /** Null while loading. */
  historyCount: number | null;
  name: string;
  subtitle: string;
  navigate: (screen: ScreenName) => void;
  onViewProfile: (userId: string) => void;
}

export const AppSidebar: FC<AppSidebarProps> = ({ screen, expanded, onToggle, ownProfile, historyCount, name, subtitle, navigate, onViewProfile }) => {
  const { t } = useTranslation();
  const { colorX: accentColor, colorO: oColor } = useSettingsStore();
  const isDeveloperMode = useDeveloperMode();
  const { isGuest } = useCurrentUser();
  const isGameActive = useGameStore((s) => s.isActive);
  const gameWinner = useGameStore((s) => s.gameWinner);
  const roomCode = useNetworkStore((s) => s.roomCode);
  const networkPhase = useNetworkStore((s) => s.phase);
  const { friends, loading: friendsLoading, error: friendsError, refresh: refreshFriends } = useFriends();
  const { unlocked, total, loading: achievementsLoading } = useAchievements();

  const visibleKeys = visibleGameNavKeys(isGameActive, gameWinner, roomCode, networkPhase, screen);
  // A guest has no profile to show.
  const accountItems = ACCOUNT_ITEMS.filter((n) => n.k !== 'profile' || !isGuest).concat(isDeveloperMode ? [DEVELOPER_ITEM] : []);
  const online = friends.filter((f) => f.onlineStatus === 'online').length;
  const badges: Partial<Record<string, string | number>> = {
    friends: friendsLoading ? '...' : online > 0 ? t('nav.onlineBadge', { count: online }) : undefined,
    achievements: achievementsLoading ? '...' : total > 0 ? `${unlocked} / ${total}` : undefined,
    history: historyCount === null ? '...' : historyCount || undefined,
  };

  return (
    <nav className="nav-panel" aria-label={t('a11y.sidebar')}>
      {/* Header */}
      <div className="nav-head">
        <button
          className="nav-toggle"
          onClick={onToggle}
          aria-label={expanded ? t('a11y.collapseSidebar') : t('a11y.expandSidebar')}
          aria-expanded={expanded}
        >
          <span className="nav-toggle-board">
            <MetaBoard game={SAMPLE_GAME} size={34} blueColor={accentColor} redColor={oColor} />
          </span>
          <span className="nav-toggle-icon">
            <Icon name={expanded ? 'panels-left' : 'panels-right'} size={18} />
          </span>
        </button>
        {expanded && (
          <div className="nav-brand">
            <span className="nav-brand-title">Ultimate</span>
            <span className="nav-brand-sub">Tic Tac Toe</span>
          </div>
        )}
      </div>

      <div className="nav-sep" />

      {/* Primary nav */}
      <div className="nav-section">
        {expanded && <div className="nav-label">{t('nav.gameSection')}</div>}
        {GAME_ITEMS.filter((n) => n.k === 'home' || visibleKeys.has(n.k)).map((n) => (
          <AppNavItem
            key={n.k}
            icon={n.icon}
            label={t(n.labelKey)}
            active={screen === n.screen}
            live={n.k === 'play' && isGameActive && screen !== n.screen}
            onClick={() => navigate(n.screen)}
          />
        ))}
      </div>

      <div className="nav-sep" />

      {/* Secondary nav */}
      <div className="nav-section">
        {expanded && <div className="nav-label">{t('nav.accountSection')}</div>}
        {accountItems.map((n) => (
          <AppNavItem
            key={n.k}
            icon={n.icon}
            label={t(n.labelKey)}
            // Somebody else's profile is not "My Profile".
            active={screen === n.screen && (n.k !== 'profile' || ownProfile)}
            badge={badges[n.k]}
            onClick={() => navigate(n.screen)}
          />
        ))}
      </div>

      {expanded && <NavFriends friends={friends} loading={friendsLoading} error={friendsError} onRetry={refreshFriends} navigate={navigate} onViewProfile={onViewProfile} />}

      <div className="nav-spacer" />

      {/* Bottom items — only in collapsed state */}
      {!expanded && (
        <AppNavItem icon="settings" label={t('nav.settings')} active={screen === 'settings'} onClick={() => navigate('settings')} />
      )}

      {/* Footer */}
      <NavFooter
        name={name}
        subtitle={subtitle}
        expanded={expanded}
        onSettings={() => navigate('settings')}
      />
    </nav>
  );
};
