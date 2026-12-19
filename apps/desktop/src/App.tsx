import { useState, useEffect, useCallback, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { getVersion } from '@tauri-apps/api/app';
import { version as packageVersion } from '../package.json';
import { useSettingsStore } from './stores/settingsStore';
import { Icon, Avatar, Kbd, ErrorBoundary } from './components/ui';
import { useGameStore } from './stores/gameStore';
import { useNetworkStore } from './stores/network.store';
import { useMatchRating } from './hooks/useMatchRating';
import { useRatingResultStore } from './stores/ratingResult.store';
import { useUserStore } from './stores/userStore';
import { useTournamentStore } from './stores/tournamentStore';
import { useUpdaterStore } from './stores/updaterStore';
import { useCurrentUser } from './hooks/useCurrentUser';
import { useAudioSync } from './hooks/useAudioSync';
import { useOnlineGame } from './hooks/useOnlineGame';
import { useResumeActiveMatch } from './hooks/useActiveMatchGuard';
import { useFriends } from './hooks/useFriends';
import { useAchievements } from './hooks/useAchievements';
import { useReplays } from './hooks/useReplays';
import { useReplayEntry } from './hooks/useReplayEntry';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import { ReconnectDialog, DisconnectedDialog, QuickSettingsDialog } from './components/navigation/AppDialogs';
import { ShortcutsGuideOverlay } from './components/navigation/ShortcutsGuideOverlay';
import { UpdateBanner } from './components/ui/UpdateBanner';
import * as audioService from '@/services/audio.service';
import type { ScreenName, ModalName } from '@ultimate-tricki/types';
import { ViewDashboard } from './pages/HomePage';
import { GameScreenHost } from './components/game/GameScreenHost';
import { ViewLobby } from './pages/LobbyPage';
import { ViewCreate } from './pages/CreatePage';
import { ViewJoin } from './pages/JoinPage';
import { ViewProfile } from './pages/ProfilePage';
import { ViewHistory } from './pages/HistoryPage';
import { ViewReplay } from './pages/ReplayPage';
import { ViewSettings } from './pages/SettingsPage';
import { ViewLogin } from './pages/LoginPage';
import { StatusBarConnection } from './components/navigation/StatusBarConnection';
import { NavFooter } from './components/navigation/NavFooter';
import { SignOutDialog } from './components/auth/SignOutDialog';
import { useAuthScreenReset } from './hooks/useAuthScreenReset';
import { ViewAchievements } from './pages/AchievementsPage';
import { ViewRanking } from './pages/RankingPage';
import { ViewFriends } from './pages/FriendsPage';
import { ViewReplays } from './pages/ReplaysPage';
import { ViewDeveloperAgents } from './pages/DeveloperAgentsPage';
import { AiBuilderScreen, TournamentPage } from './pages';
import { LeaveTournamentDialog } from './components/tournament/LeaveTournamentDialog';
import { MetaBoard } from './components/game/MetaBoard';
import { ResultModal } from './components/game/ResultModal';
import { FlagModal } from './components/game/FlagModal';
import { useResign } from './hooks/useResign';
import { buildSampleGame } from '@ultimate-tricki/game-core';
import { buildAccentVars, buildRedVars } from '@ultimate-tricki/ui';
import { useThemeSync } from './hooks/useThemeSync';
import { useDeveloperMode } from './config/features';
import { agentTierFromId } from './config/aiAgents';
import { matchSeconds } from './utils/matchDuration';
import { shouldConfirmLeavingTournament, shouldTeardownFinishedMatch, visibleGameNavKeys } from './utils/gameNav';

const NAV = [
  { k: 'home', icon: 'home', labelKey: 'nav.home', screen: 'home' },
  { k: 'play', icon: 'play', labelKey: 'nav.play', screen: 'game' },
  { k: 'create', icon: 'plus', labelKey: 'nav.createGame', screen: 'create' },
  { k: 'join', icon: 'users', labelKey: 'nav.joinGame', screen: 'join' },
  { k: 'lobby', icon: 'chat', labelKey: 'nav.lobby', screen: 'lobby' },
  { k: 'history', icon: 'history', labelKey: 'nav.history', screen: 'history' },
  { k: 'profile', icon: 'user', labelKey: 'nav.profile', screen: 'profile' },
] as const;

const NAV_SUB_BASE: Array<{ k: string; icon: string; labelKey: string; screen: ScreenName }> = [
  { k: 'achievements', icon: 'trophy', labelKey: 'nav.achievements', screen: 'achievements' },
  { k: 'ranking', icon: 'medal', labelKey: 'nav.ranking', screen: 'ranking' },
  { k: 'friends', icon: 'users', labelKey: 'nav.friends', screen: 'friends' },
  { k: 'replays', icon: 'replay', labelKey: 'nav.replays', screen: 'replays' },
  { k: 'ai-builder', icon: 'cpu', labelKey: 'nav.aiBuilder', screen: 'ai-builder' },
  { k: 'tournament', icon: 'trophy', labelKey: 'nav.tournament', screen: 'tournament' },
];


function getScreenTitle(s: ScreenName): string {
  const map: Record<ScreenName, string> = {
    home: 'Home',
    game: 'Game in Progress',
    lobby: 'Lobby',
    create: 'Create Game',
    join: 'Join Game',
    profile: 'Profile',
    history: 'History',
    replay: 'Replay',
    settings: 'Settings',
    achievements: 'Achievements',
    ranking: 'Global Ranking',
    friends: 'Friends',
    replays: 'Saved Replays',
    'developer-agents': 'Python Agents',
    'ai-builder': 'AI Builder',
    tournament: 'Tournament',
  };
  return map[s];
}

function getScreenIcon(s: ScreenName): string {
  const map: Record<ScreenName, string> = {
    home: 'home',
    game: 'play',
    lobby: 'chat',
    create: 'plus',
    join: 'users',
    profile: 'user',
    history: 'history',
    replay: 'replay',
    settings: 'settings',
    achievements: 'trophy',
    ranking: 'medal',
    friends: 'users',
    replays: 'replay',
    'developer-agents': 'cpu',
    'ai-builder': 'cpu',
    tournament: 'trophy',
  };
  return map[s];
}

export const UnderConstruction: FC<{ label: string; icon: string; navigate: (s: ScreenName) => void }> = ({ label, icon, navigate }) => (
  <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%' }}>
    <div style={{ marginBottom: 24 }}>
      <button className="btn ghost sm" onClick={() => navigate('home')}><Icon name="arrow-l" size={14}/> Home</button>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 'calc(100% - 80px)', gap: 20, textAlign: 'center' }}>
      <div style={{ width: 72, height: 72, borderRadius: 16, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={32} style={{ color: 'var(--text-3)' }} />
      </div>
      <div>
        <div className="t-h1" style={{ marginBottom: 8 }}>{label}</div>
        <div className="muted" style={{ fontSize: 14 }}>This section is under construction.</div>
        <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>We are working on it — check back soon.</div>
      </div>
      <span className="chip amber">Coming Soon</span>
    </div>
  </div>
);

const SAMPLE_GAME = buildSampleGame();

function App() {
  const [screen, setScreen] = useState<ScreenName>('home');
  const [modal, setModal] = useState<ModalName>(null);
  /** Where the user was going when asked about the running tournament. */
  const [leavingTo, setLeavingTo] = useState<ScreenName | null>(null);
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const { replay, openStoredReplay, openFinishedReplay, closeReplay, guardTarget } = useReplayEntry(screen, (s) => navigate(s));
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [appVersion, setAppVersion] = useState<string>(packageVersion);
  const { game, playerX, playerO, timeControl, mode, gameWinner, terminationReason, agentFailure, startedAtMs, endedAtMs } = useGameStore();
  const isGameActive = useGameStore((s) => s.isActive);
  const startLocalGame = useGameStore((s) => s.startLocalGame);
  const startAiGame = useGameStore((s) => s.startAiGame);
  const aiAgentId = useGameStore((s) => s.aiAgentId);
  const botSide = useGameStore((s) => s.botSide);
  const startCustomModelGame = useGameStore((s) => s.startCustomModelGame);
  const customModelIr = useGameStore((s) => s.customModelIr);
  const resetGame = useGameStore((s) => s.resetGame);
  const ratingResult = useRatingResultStore((s) => s.result);
  const { rating: matchKind } = useMatchRating();
  const roomCode = useNetworkStore((s) => s.roomCode);
  const networkPhase = useNetworkStore((s) => s.phase);
  const visibleNavKeys = visibleGameNavKeys(isGameActive, gameWinner, roomCode, networkPhase, screen);

  // Custom Python agents have no fixed difficulty id, so they always map to the
  // 'custom' (Neural Master) avatar; built-in agents resolve their tier from `aiAgentId`.
  const resultBotTier = mode === 'custom_agent' ? 'custom' : mode === 'ai' ? agentTierFromId(aiAgentId) : undefined;

  const xCaptures = game.sb.filter((s) => s.winner === 'X').length;
  const oCaptures = game.sb.filter((s) => s.winner === 'O').length;
  const movesCount = game.history.length;

  const liveDots: Partial<Record<string, boolean>> = {
    play: isGameActive,
    lobby: false,
  };

  const { colorX: accentColor, colorO: oColor, theme, reduceMotion, density } = useSettingsStore();
  const isDeveloperMode = useDeveloperMode();
  const { t } = useTranslation();

  const NAV_SUB: Array<{ k: string; icon: string; labelKey: string; screen: ScreenName }> = [
    ...NAV_SUB_BASE,
    ...(isDeveloperMode
      ? [{ k: 'developer-agents', icon: 'cpu', labelKey: 'nav.developerAgents', screen: 'developer-agents' as ScreenName }]
      : []),
  ];


  const { authChecked, session, isGuest, guestName } = useCurrentUser();
  const { profile, signIn, signUp, enterAsGuest, resetPasswordForEmail } = useUserStore();
  const loginOpen = useUserStore((s) => s.loginOpen);
  const closeLogin = useUserStore((s) => s.closeLogin);
  const signOutDialogOpen = useUserStore((s) => s.signOutDialogOpen);

  useAudioSync();

  const { friends, loading: friendsLoading } = useFriends();
  const { unlocked: achievementsUnlocked, total: achievementsTotal, loading: achievementsLoading } = useAchievements();
  const { replays, loading: replaysLoading } = useReplays();

  useEffect(() => {
    document.documentElement.setAttribute('data-density', density);
  }, [density]);

  useEffect(() => {
    audioService.startMusic();
    return () => audioService.stopMusic();
  }, []);

  useEffect(() => {
    // Outside Tauri (browser dev/tests) the IPC call rejects; keep the package.json version.
    void getVersion()
      .then((ver) => { if (ver) setAppVersion(ver); })
      .catch(() => {});
  }, []);

  // Non-blocking startup update check; failures are logged silently (see updaterStore).
  useEffect(() => {
    void useUpdaterStore.getState().checkForUpdate({ silent: true });
  }, []);

  useEffect(() => {
    const rootStyle = document.documentElement.style;
    for (const [name, value] of Object.entries(buildAccentVars(accentColor))) rootStyle.setProperty(name, value);
    for (const [name, value] of Object.entries(buildRedVars(oColor))) rootStyle.setProperty(name, value);
  }, [accentColor, oColor]);

  useThemeSync(theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-reduce-motion', String(reduceMotion));
  }, [reduceMotion]);

  const goTo = (requested: ScreenName) => {
    const s = guardTarget(requested);
    setLeavingTo(null);
    if (s !== 'profile') setViewingUserId(null);
    // Leaving a finished match (sidebar, result modal Home, ...) ends it, so
    // the sidebar returns to Create/Join instead of keeping a stale Play.
    if (shouldTeardownFinishedMatch(s, useGameStore.getState().gameWinner)) {
      resetGame();
      cleanupRoom();
    }
    setScreen(s);
  };

  /** Navigation chosen by the user; `goTo` is for the one the app decides. */
  const navigate = (s: ScreenName) => {
    if (shouldConfirmLeavingTournament(screen, s, useTournamentStore.getState().status === 'running')) setLeavingTo(s);
    else goTo(s);
  };

  const { resuming } = useResumeActiveMatch(goTo);

  const navigateToProfile = (userId: string) => {
    setViewingUserId(userId);
    setScreen('profile');
  };

  const handleRematch = () => {
    setModal(null);
    if (mode === 'ai' && customModelIr) {
      startCustomModelGame(playerX, playerO, customModelIr, timeControl);
    } else if (mode === 'ai' && aiAgentId) {
      startAiGame(playerX, aiAgentId, timeControl);
    } else {
      startLocalGame(playerX, playerO, timeControl);
    }
    navigate('game');
  };

  const handleBackToBuilder = () => {
    setModal(null);
    resetGame();
    navigate('ai-builder');
  };

  useEffect(() => {
    if (modal === 'victory' || modal === 'defeat' || modal === 'draw') {
      setModal(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const { createRoom, joinRoom, retryConnection, sendReady, sendStartGame, sendMove, sendResign, sendChat, cleanupRoom } = useOnlineGame(goTo);

  const { resign, requestResign } = useResign({
    navigate, sendResign, closeDialog: () => setModal(null), openDialog: () => setModal('flag'),
  });

  const showTabs = screen === 'profile';

  const isAuthenticated = !!session || isGuest;
  useAuthScreenReset(isAuthenticated, isGuest, () => goTo('home'));
  const closeShortcuts = useCallback(() => setShowShortcuts(false), []);
  useGlobalShortcuts({
    enabled: authChecked && !resuming && isAuthenticated && modal === null && !signOutDialogOpen && !loginOpen,
    onNavigate: (s) => { setShowShortcuts(false); navigate(s); },
    onToggleGuide: () => setShowShortcuts((open) => !open),
  });

  if (!authChecked || resuming) {
    return (
      <main className="app is-fullscreen" style={{ display: 'grid', placeItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: 'linear-gradient(140deg,#3B82F6,#8B5CF6)',
            display: 'grid', placeItems: 'center',
            boxShadow: '0 4px 20px rgba(59,130,246,.4)',
          }}>
            <span style={{ fontWeight: 800, color: '#fff', fontSize: 22 }}>U</span>
          </div>
          <div className="t-cap" role="status">Verifying session...</div>
        </div>
      </main>
    );
  }

  // For a guest it is an overlay, so the app underneath (Settings tab, online room) stays as it was.
  const loginView = (
    <ViewLogin
      onCancel={isAuthenticated ? closeLogin : undefined}
      navigate={navigate}
      blueColor={accentColor}
      onSignIn={async (email, password, rememberMe) => {
        await signIn(email, password, rememberMe);
        navigate('home');
      }}
      onSignUp={async (email, password, username) => {
        const signedIn = await signUp(email, password, username);
        if (signedIn) navigate('home');
        return signedIn;
      }}
      onGuest={async () => {
        await enterAsGuest();
        navigate('home');
      }}
      onForgotPassword={resetPasswordForEmail}
    />
  );

  if (!isAuthenticated) {
    return <div className="app is-fullscreen">{loginView}</div>;
  }

  const displayInitial = isGuest ? (guestName?.[0] ?? 'G') : (profile?.username?.[0] ?? '?');
  const displayName = isGuest ? (guestName ?? 'Guest') : (profile?.username ?? '...');
  const eloLine = isGuest ? 'Guest Mode' : (profile ? `${profile.rating} · ELO` : '...');

  return (
    <div className={`app${sidebarOpen ? '' : ' is-collapsed'}`}>
      {/* Nav panel */}
      <nav className="nav-panel" aria-label={t('a11y.sidebar')}>
        {/* Header */}
        <div className="nav-head">
          <button
            className="nav-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? t('a11y.collapseSidebar') : t('a11y.expandSidebar')}
            aria-expanded={sidebarOpen}
          >
            <span className="nav-toggle-board">
              <MetaBoard game={SAMPLE_GAME} size={34} blueColor={accentColor} redColor={oColor} />
            </span>
            <span className="nav-toggle-icon">
              <Icon name={sidebarOpen ? 'panels-left' : 'panels-right'} size={18} />
            </span>
          </button>
          {sidebarOpen && (
            <div className="nav-brand">
              <span className="nav-brand-title">Ultimate</span>
              <span className="nav-brand-sub">Tic Tac Toe</span>
            </div>
          )}
        </div>

        <div className="nav-sep" />

        {/* Primary nav */}
        <div className="nav-section">
          {sidebarOpen && <div className="nav-label">{t('nav.gameSection')}</div>}
          {NAV.slice(0, 5).filter((n) => n.k === 'home' || visibleNavKeys.has(n.k)).map((n) => (
            <button
              key={n.k}
              onClick={() => navigate(n.screen as ScreenName)}
              className={`nav-item ${screen === n.screen ? 'active' : ''}`}
              aria-current={screen === n.screen ? 'page' : undefined}
              title={t(n.labelKey)}
            >
              <Icon name={n.icon} size={16} className="nav-icon" />
              <span className="nav-text">{t(n.labelKey)}</span>
              {liveDots[n.k] && screen !== n.screen && <span className="live-dot" />}
            </button>
          ))}
        </div>

        <div className="nav-sep" />

        {/* Secondary nav */}
        <div className="nav-section">
          {sidebarOpen && <div className="nav-label">{t('nav.accountSection')}</div>}
          {NAV_SUB.map((n) => {
            let badge: string | number | undefined;
            if (n.k === 'friends') {
              if (friendsLoading) {
                badge = '...';
              } else {
                const onlineCount = friends.filter((f) => f.onlineStatus === 'online').length;
                badge = onlineCount > 0 ? `${onlineCount} online` : undefined;
              }
            } else if (n.k === 'achievements') {
              if (achievementsLoading) {
                badge = '...';
              } else {
                badge = achievementsTotal > 0 ? `${achievementsUnlocked} / ${achievementsTotal}` : undefined;
              }
            } else if (n.k === 'replays') {
              if (replaysLoading) {
                badge = '...';
              } else {
                badge = replays.length > 0 ? replays.length : undefined;
              }
            }
            return (
              <button key={n.k} className={`nav-item ${screen === n.screen ? 'active' : ''}`} aria-current={screen === n.screen ? 'page' : undefined} onClick={() => navigate(n.screen as ScreenName)} title={t(n.labelKey)}>
                <Icon name={n.icon} size={16} className="nav-icon" />
                <span className="nav-text">{t(n.labelKey)}</span>
                {badge !== undefined && <span className="nav-count">{badge}</span>}
              </button>
            );
          })}
        </div>

        {/* Friends section — only when expanded */}
        {sidebarOpen && (
          <div className="nav-section">
            <div className="nav-label">
              <span>{t('nav.friendsSection')}</span>
              <button
                className="btn icon ghost"
                style={{ width: 18, height: 18, padding: 0 }}
                onClick={() => navigate('friends')}
                aria-label={t('a11y.addFriend')}
              >
                <Icon name="plus" size={12} />
              </button>
            </div>
            {friendsLoading ? (
              <div style={{ padding: '8px 10px', color: 'var(--text-2)', fontSize: 11.5 }}>
                Loading...
              </div>
            ) : friends.length === 0 ? (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  padding: '12px 8px',
                  gap: 6,
                  color: 'var(--text-2)',
                }}
              >
                <span
                  className="anim-mosquito"
                  style={{ fontSize: 22 }}
                  title={t('nav.noFriendsOnline')}
                >
                  🦟
                </span>
                <span style={{ fontSize: 10.5, textAlign: 'center', lineHeight: 1.3 }}>
                  {t('nav.noFriendsOnline')}
                </span>
              </div>
            ) : (
              <>
                {friends.slice(0, 3).map((f) => (
                  <div key={f.friendship.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px', color: 'var(--text-2)' }}>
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
                  <button
                    className="nav-item"
                    style={{ padding: '5px 10px', color: 'var(--text-2)', fontSize: 11.5 }}
                    onClick={() => navigate('friends')}
                  >
                    <Icon name="users" size={12} />
                    <span>View more ({friends.length - 3} more)</span>
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <div className="nav-spacer" />

        {/* Bottom items — only in collapsed state */}
        {!sidebarOpen && (
          <button
            className={`nav-item ${screen === 'settings' ? 'active' : ''}`}
            aria-current={screen === 'settings' ? 'page' : undefined}
            onClick={() => navigate('settings')}
            title={t('nav.settings')}
          >
            <Icon name="settings" size={16} className="nav-icon" />
            <span className="nav-text">{t('nav.settings')}</span>
          </button>
        )}

        {/* Footer */}
        <NavFooter
          initial={displayInitial}
          name={displayName}
          subtitle={eloLine}
          expanded={sidebarOpen}
          onSettings={() => navigate('settings')}
        />
      </nav>


      {/* Main */}
      <main className="main">
        {showTabs && (
          <div className="view-tabs">
            <div className="view-tab active">
              <Icon name={getScreenIcon(screen)} size={13} />
              {getScreenTitle(screen)}
            </div>
            <div className="spacer" />
          </div>
        )}
        <UpdateBanner />
        <ErrorBoundary resetKey={screen} onHome={() => navigate('home')}>
        <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
          {screen === 'home' && (
            <ViewDashboard navigate={navigate} blueColor={accentColor} redColor={oColor} onSelectReplay={openStoredReplay} />
          )}
          <GameScreenHost
            screen={screen}
            replayFrom={replay?.from ?? null}
            blueColor={accentColor}
            redColor={oColor}
            navigate={navigate}
            openModal={setModal}
            onSendMove={sendMove}
            onResign={requestResign}
          />
          {screen === 'lobby' && (
            <ViewLobby
              navigate={navigate}
              blueColor={accentColor}
              redColor={oColor}
              onReady={sendReady}
              onStartGame={() => { cleanupRoom(); sendStartGame(); }}
              onRetry={retryConnection}
              onSendChat={sendChat}
            />
          )}
          {screen === 'create' && (
            <ViewCreate
              navigate={navigate}
              blueColor={accentColor}
              playerName={profile || isGuest ? displayName : 'Player'}
              onCreateRoom={createRoom}
            />
          )}
          {screen === 'join' && (
            <ViewJoin
              navigate={navigate}
              blueColor={accentColor}
              redColor={oColor}
              playerName={profile || isGuest ? displayName : 'Player'}
              onJoinRoom={joinRoom}
            />
          )}
          {screen === 'profile' && (
            <ViewProfile
              navigate={navigate}
              blueColor={accentColor}
              redColor={oColor}
              userId={viewingUserId ?? undefined}
            />
          )}
          {screen === 'history' && (
            <ViewHistory
              navigate={navigate}
              blueColor={accentColor}
              redColor={oColor}
              onSelectReplay={openStoredReplay}
            />
          )}
          {screen === 'replay' && (
            <ViewReplay
              blueColor={accentColor}
              redColor={oColor}
              replay={replay}
              onBack={closeReplay}
            />
          )}
          {screen === 'settings' && (
            <ViewSettings navigate={navigate} blueColor={accentColor} />
          )}
          {screen === 'achievements' && (
            <ViewAchievements navigate={navigate} blueColor={accentColor} redColor={oColor} />
          )}
          {screen === 'ranking' && (
            <ViewRanking navigate={navigate} blueColor={accentColor} redColor={oColor} />
          )}
          {screen === 'friends' && (
            <ViewFriends navigate={navigate} blueColor={accentColor} redColor={oColor} navigateToProfile={navigateToProfile} />
          )}
          {screen === 'replays' && (
            <ViewReplays
              navigate={navigate}
              blueColor={accentColor}
              redColor={oColor}
              onSelectReplay={openStoredReplay}
            />
          )}
          {screen === 'developer-agents' && isDeveloperMode && (
            <ViewDeveloperAgents navigate={navigate} />
          )}
          {screen === 'ai-builder' && <AiBuilderScreen navigate={navigate} blueColor={accentColor} redColor={oColor} />}
          {screen === 'tournament' && <TournamentPage navigate={navigate} blueColor={accentColor} redColor={oColor} />}

          {(modal === 'victory' || modal === 'defeat' || modal === 'draw') && (
            <ResultModal
              kind={modal}
              winner={gameWinner ?? 'draw'}
              terminationReason={terminationReason}
              agentFailure={agentFailure}
              playerX={playerX}
              playerO={playerO}
              xCaptures={xCaptures}
              oCaptures={oCaptures}
              movesCount={movesCount}
              durationSeconds={startedAtMs === null ? null : matchSeconds({ startedAtMs, endedAtMs }, Date.now())}
              mode={mode}
              rating={ratingResult}
              ratedLabel={mode === 'online' ? (matchKind === 'rated' ? 'Rated' : 'Casual') : undefined}
              botSide={botSide}
              botTier={resultBotTier}
              onClose={() => setModal(null)}
              onRematch={handleRematch}
              onBackToBuilder={mode === 'ai' && customModelIr ? handleBackToBuilder : undefined}
              blueColor={accentColor}
              redColor={oColor}
              onNavigateHome={() => navigate('home')}
              onNavigateReplay={openFinishedReplay}
            />
          )}
          {modal === 'reconnect' && (
            <ReconnectDialog onClose={() => setModal(null)} />
          )}
          {modal === 'flag' && (
            <FlagModal onClose={() => setModal(null)} onResign={resign} />
          )}
          {modal === 'settings' && <QuickSettingsDialog onClose={() => setModal(null)} />}
          {modal === 'disconnected' && (
            <DisconnectedDialog onBack={() => setModal(null)} navigate={navigate} />
          )}
        </div>
        </ErrorBoundary>
      </main>

      <SignOutDialog />
      {loginOpen && <div style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'var(--bg)' }}>{loginView}</div>}

      {leavingTo !== null && (
        <LeaveTournamentDialog
          onStay={() => setLeavingTo(null)}
          onKeepRunning={() => goTo(leavingTo)}
          onCancelTournament={() => { void useTournamentStore.getState().cancel(); goTo(leavingTo); }}
        />
      )}

      {/* Statusbar */}
      <footer className="statusbar">
        <StatusBarConnection signedIn={!!session && !isGuest} guest={isGuest} />
        <div className="spacer" />
        <div className="pill">
          <span>{replaysLoading ? '...' : `${replays.length} matches`}</span>
        </div>
        <div className="pill">
          <span>ELO {profile?.rating ?? '—'}</span>
        </div>
        <button
          type="button"
          className="pill"
          onClick={() => setShowShortcuts((open) => !open)}
          aria-expanded={showShortcuts}
          style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer' }}
        >
          <Icon name="kbd" size={11} />
          <Kbd>?</Kbd>
          <span style={{ marginLeft: 4 }}>{t('shortcuts.pill', { defaultValue: 'shortcuts' })}</span>
        </button>
        <div className="pill">
          <span>v{appVersion}</span>
        </div>
      </footer>
      {showShortcuts && <ShortcutsGuideOverlay onClose={closeShortcuts} />}
    </div>
  );
}

export default App;
