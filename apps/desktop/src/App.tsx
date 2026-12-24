import { useState, useEffect, useCallback, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { getVersion } from '@tauri-apps/api/app';
import { version as packageVersion } from '../package.json';
import { useSettingsStore } from './stores/settingsStore';
import { Icon, Kbd, ErrorBoundary } from './components/ui';
import { useGameStore } from './stores/gameStore';
import { useNetworkStore } from './stores/network.store';
import { useRematchOffer } from './hooks/useRematchOffer';
import { useChallengeStore } from './stores/challenge.store';
import { useChallengeRoom } from './hooks/useChallengeRoom';
import { useMatchRating } from './hooks/useMatchRating';
import { usePlayerIds } from './hooks/usePlayerIds';
import { useRatingResultStore } from './stores/ratingResult.store';
import { useUserStore } from './stores/userStore';
import { useTournamentStore } from './stores/tournamentStore';
import { useUpdaterStore } from './stores/updaterStore';
import { useCurrentUser } from './hooks/useCurrentUser';
import { useAudioSync } from './hooks/useAudioSync';
import { useOnlineGame } from './hooks/useOnlineGame';
import { useQuickMatch } from './hooks/useQuickMatch';
import { useResumeActiveMatch } from './hooks/useActiveMatchGuard';
import { useLiveMatchWatch } from './hooks/useLiveMatchWatch';
import { useAchievementNews } from './hooks/useAchievementNews';
import { LiveMatchNotice } from './components/match/LiveMatchNotice';
import { AchievementToast } from './components/profile/AchievementToast';
import { useFriends } from './hooks/useFriends';
import { useAchievements } from './hooks/useAchievements';
import { useMatchHistory } from './hooks/useMatchHistory';
import { useReplayEntry } from './hooks/useReplayEntry';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import { ReconnectDialog, DisconnectedDialog, QuickSettingsDialog } from './components/navigation/AppDialogs';
import { ShortcutsGuideOverlay } from './components/navigation/ShortcutsGuideOverlay';
import { UpdateBanner } from './components/ui/UpdateBanner';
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
import { NavFriends } from './components/navigation/NavFriends';
import { StatusBarConnection } from './components/navigation/StatusBarConnection';
import { NavFooter } from './components/navigation/NavFooter';
import { SignOutDialog } from './components/auth/SignOutDialog';
import { useAuthScreenReset } from './hooks/useAuthScreenReset';
import { ViewAchievements } from './pages/AchievementsPage';
import { ViewRanking } from './pages/RankingPage';
import { ViewFriends } from './pages/FriendsPage';
import { ViewDeveloperAgents } from './pages/DeveloperAgentsPage';
import { AiBuilderScreen, TournamentPage } from './pages';
import { LeaveTournamentDialog } from './components/tournament/LeaveTournamentDialog';
import { IncomingChallenge } from './components/challenge/IncomingChallenge';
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
import { DEFAULT_PLAYER_NAME } from './utils/playerName';
import { shouldConfirmLeavingTournament, shouldTeardownFinishedMatch, visibleGameNavKeys } from './utils/gameNav';

const NAV = [
  { k: 'home', icon: 'home', labelKey: 'nav.home', screen: 'home' },
  { k: 'play', icon: 'play', labelKey: 'nav.play', screen: 'game' },
  { k: 'create', icon: 'plus', labelKey: 'nav.createGame', screen: 'create' },
  { k: 'join', icon: 'users', labelKey: 'nav.joinGame', screen: 'join' },
  { k: 'lobby', icon: 'chat', labelKey: 'nav.lobby', screen: 'lobby' },
] as const;

const NAV_SUB_BASE: Array<{ k: string; icon: string; labelKey: string; screen: ScreenName }> = [
  { k: 'profile', icon: 'user', labelKey: 'nav.profile', screen: 'profile' },
  { k: 'history', icon: 'history', labelKey: 'nav.history', screen: 'history' },
  { k: 'achievements', icon: 'trophy', labelKey: 'nav.achievements', screen: 'achievements' },
  { k: 'ranking', icon: 'medal', labelKey: 'nav.ranking', screen: 'ranking' },
  { k: 'friends', icon: 'users', labelKey: 'nav.friends', screen: 'friends' },
  { k: 'ai-builder', icon: 'cpu', labelKey: 'nav.aiBuilder', screen: 'ai-builder' },
  { k: 'tournament', icon: 'trophy', labelKey: 'nav.tournament', screen: 'tournament' },
];

export const UnderConstruction: FC<{ label: string; icon: string; navigate: (s: ScreenName) => void }> = ({ label, icon, navigate }) => {
  const { t } = useTranslation();
  return (
  <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%' }}>
    <div style={{ marginBottom: 24 }}>
      <button className="btn ghost sm" onClick={() => navigate('home')}><Icon name="arrow-l" size={14}/> {t('nav.home')}</button>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 'calc(100% - 80px)', gap: 20, textAlign: 'center' }}>
      <div style={{ width: 72, height: 72, borderRadius: 16, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={32} style={{ color: 'var(--text-3)' }} />
      </div>
      <div>
        <div className="t-h1" style={{ marginBottom: 8 }}>{label}</div>
        <div className="muted" style={{ fontSize: 14 }}>{t('underConstruction.title')}</div>
        <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{t('underConstruction.body')}</div>
      </div>
      <span className="chip amber">{t('profile.comingSoon')}</span>
    </div>
  </div>
  );
};

const SAMPLE_GAME = buildSampleGame();

function App() {
  const [screen, setScreen] = useState<ScreenName>('home');
  const [modal, setModal] = useState<ModalName>(null);
  /** Where the user was going when asked about the running tournament. */
  const [leavingTo, setLeavingTo] = useState<ScreenName | null>(null);
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  /** Where Back goes from a profile. */
  const [profileFrom, setProfileFrom] = useState<ScreenName>('home');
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
  const playerIds = usePlayerIds();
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



  const { authChecked, session, isGuest, guestName } = useCurrentUser();

  const NAV_SUB: Array<{ k: string; icon: string; labelKey: string; screen: ScreenName }> = [
    // A guest has no profile to show.
    ...NAV_SUB_BASE.filter((n) => n.k !== 'profile' || !isGuest),
    ...(isDeveloperMode
      ? [{ k: 'developer-agents', icon: 'cpu', labelKey: 'nav.developerAgents', screen: 'developer-agents' as ScreenName }]
      : []),
  ];

  const { profile, signIn, signUp, enterAsGuest, resetPasswordForEmail } = useUserStore();
  const loginOpen = useUserStore((s) => s.loginOpen);
  const closeLogin = useUserStore((s) => s.closeLogin);
  const signOutDialogOpen = useUserStore((s) => s.signOutDialogOpen);

  useAudioSync();

  const { friends, loading: friendsLoading, error: friendsError, refresh: refreshFriends } = useFriends();
  const { unlocked: achievementsUnlocked, total: achievementsTotal, loading: achievementsLoading } = useAchievements();
  const { matches, loading: matchesLoading } = useMatchHistory();

  useEffect(() => {
    document.documentElement.setAttribute('data-density', density);
  }, [density]);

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
    // From the menu the profile is one's own; `navigateToProfile` sets another one after this.
    setViewingUserId(null);
    if (s === 'profile') setProfileFrom(screen === 'profile' ? 'home' : screen);
    // Leaving a finished match (sidebar, result modal Home, ...) ends it, so
    // the sidebar returns to Create/Join instead of keeping a stale Play.
    if (shouldTeardownFinishedMatch(s, useGameStore.getState().gameWinner)) {
      cleanupRoom();
      if (useGameStore.getState().mode === 'online') resetOnline();
      resetGame();
    }
    setScreen(s);
  };

  /** Navigation chosen by the user; `goTo` is for the one the app decides. */
  const navigate = (s: ScreenName) => {
    if (shouldConfirmLeavingTournament(screen, s, useTournamentStore.getState().status === 'running')) setLeavingTo(s);
    else goTo(s);
  };

  const { resuming } = useResumeActiveMatch(goTo);
  useLiveMatchWatch();
  useAchievementNews();

  const navigateToProfile = (userId: string) => {
    const from = screen === 'profile' ? profileFrom : screen;
    navigate('profile');
    setViewingUserId(userId);
    setProfileFrom(from);
  };

  const handleRematch = () => {
    // Online the rival has to agree: the result stays open until the match starts.
    if (mode === 'online') { requestRematch(); return; }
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

  // A rematch started by the rival's answer leaves the result of the last match behind.
  useEffect(() => {
    if (gameWinner === null) setModal((m) => (m === 'victory' || m === 'defeat' || m === 'draw' ? null : m));
  }, [gameWinner]);

  const { createRoom, joinRoom, retryConnection, sendReady, sendStartGame, sendMove, sendResign, sendChat, requestRematch, cleanupRoom, reset: resetOnline } = useOnlineGame(goTo);
  const quickMatch = useQuickMatch({ createRoom, joinRoom, reset: resetOnline });
  const rematchOffer = useRematchOffer();

  // Challenges between friends, on any screen.
  const accountId = session && !isGuest ? session.userId : null;
  const tournamentRunning = useTournamentStore((s) => s.status === 'running');
  useEffect(() => (accountId === null ? undefined : useChallengeStore.getState().listen(accountId)), [accountId]);
  const leaveRoom = (): void => {
    if (useNetworkStore.getState().roomCode !== null) {
      cleanupRoom();
      resetOnline();
    }
    // Otherwise goTo would close the new room as part of the finished match.
    if (useGameStore.getState().gameWinner !== null) resetGame();
  };
  useChallengeRoom(profile?.username ?? null, { createRoom, joinRoom, leaveRoom });
  const leaveChallenge = (): void => {
    useChallengeStore.getState().withdraw();
    leaveRoom();
    goTo('friends');
  };

  const { resign, requestResign } = useResign({
    navigate, sendResign, closeDialog: () => setModal(null), openDialog: () => setModal('flag'),
  });

  const isAuthenticated = !!session || isGuest;
  useAuthScreenReset(isAuthenticated, isGuest, () => goTo('home'));
  const closeShortcuts = useCallback(() => setShowShortcuts(false), []);
  useGlobalShortcuts({
    enabled: authChecked && !resuming && isAuthenticated && modal === null && !signOutDialogOpen && !loginOpen,
    onNavigate: (s) => { setShowShortcuts(false); navigate(s); },
    onToggleGuide: () => setShowShortcuts((open) => !open),
  });

  useEffect(() => {
    document.title = t('pageTitle.template', { page: t(`pageTitle.${screen}`) });
  }, [t, screen]);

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
          <div className="t-cap" role="status">{t('auth.verifyingSession')}</div>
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

  const displayName = isGuest ? (guestName ?? t('auth.guest')) : (profile?.username ?? '...');
  const eloLine = isGuest ? t('auth.guestMode') : (profile ? `${profile.rating} · ELO` : '...');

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
          {NAV.filter((n) => n.k === 'home' || visibleNavKeys.has(n.k)).map((n) => (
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
            // Somebody else's profile is not "My Profile".
            const current = screen === n.screen && (n.k !== 'profile' || viewingUserId === null);
            let badge: string | number | undefined;
            if (n.k === 'friends') {
              if (friendsLoading) {
                badge = '...';
              } else {
                const onlineCount = friends.filter((f) => f.onlineStatus === 'online').length;
                badge = onlineCount > 0 ? t('nav.onlineBadge', { count: onlineCount }) : undefined;
              }
            } else if (n.k === 'achievements') {
              if (achievementsLoading) {
                badge = '...';
              } else {
                badge = achievementsTotal > 0 ? `${achievementsUnlocked} / ${achievementsTotal}` : undefined;
              }
            } else if (n.k === 'history') {
              if (matchesLoading) {
                badge = '...';
              } else {
                badge = matches.length > 0 ? matches.length : undefined;
              }
            }
            return (
              <button key={n.k} className={`nav-item ${current ? 'active' : ''}`} aria-current={current ? 'page' : undefined} onClick={() => navigate(n.screen as ScreenName)} title={t(n.labelKey)}>
                <Icon name={n.icon} size={16} className="nav-icon" />
                <span className="nav-text">{t(n.labelKey)}</span>
                {badge !== undefined && <span className="nav-count">{badge}</span>}
              </button>
            );
          })}
        </div>

        {sidebarOpen && <NavFriends friends={friends} loading={friendsLoading} error={friendsError} onRetry={refreshFriends} navigate={navigate} onViewProfile={navigateToProfile} />}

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
          name={displayName}
          subtitle={eloLine}
          expanded={sidebarOpen}
          onSettings={() => navigate('settings')}
        />
      </nav>


      {/* Main */}
      <main className="main">
        <UpdateBanner />
        <LiveMatchNotice onContinued={() => { setModal(null); goTo('game'); }} />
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
            onSendChat={sendChat}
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
              onLeaveChallenge={leaveChallenge}
            />
          )}
          {screen === 'create' && (
            <ViewCreate
              navigate={navigate}
              playerName={profile || isGuest ? displayName : DEFAULT_PLAYER_NAME}
              onCreateRoom={createRoom}
              onQuickMatch={quickMatch}
            />
          )}
          {screen === 'join' && (
            <ViewJoin
              navigate={navigate}
              blueColor={accentColor}
              redColor={oColor}
              playerName={profile || isGuest ? displayName : DEFAULT_PLAYER_NAME}
              onJoinRoom={joinRoom}
            />
          )}
          {screen === 'profile' && (
            <ViewProfile
              navigate={navigate}
              blueColor={accentColor}
              redColor={oColor}
              userId={viewingUserId ?? undefined}
              onBack={() => navigate(profileFrom)}
              backLabel={t(`pageTitle.${profileFrom}`)}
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
            <ViewAchievements navigate={navigate} />
          )}
          {screen === 'ranking' && (
            <ViewRanking navigate={navigate} blueColor={accentColor} redColor={oColor} navigateToProfile={navigateToProfile} />
          )}
          {screen === 'friends' && (
            <ViewFriends navigate={navigate} blueColor={accentColor} redColor={oColor} navigateToProfile={navigateToProfile} />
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
              playerXId={playerIds.X}
              playerOId={playerIds.O}
              xCaptures={xCaptures}
              oCaptures={oCaptures}
              movesCount={movesCount}
              durationSeconds={startedAtMs === null ? null : matchSeconds({ startedAtMs, endedAtMs }, Date.now())}
              mode={mode}
              rating={ratingResult}
              ratedLabel={mode === 'online' ? (matchKind === 'rated' ? t('game.matchRated') : t('game.matchCasual')) : undefined}
              botSide={botSide}
              botTier={resultBotTier}
              onClose={() => setModal(null)}
              onRematch={handleRematch}
              rematch={mode === 'online' ? rematchOffer : undefined}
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
      <AchievementToast onOpen={() => navigate('achievements')} />
      <IncomingChallenge inMatch={tournamentRunning || (screen === 'game' && isGameActive && gameWinner === null)} onAccepted={() => goTo('lobby')} />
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
          <span>{matchesLoading ? '...' : t('history.count', { count: matches.length })}</span>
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
          <span style={{ marginLeft: 4 }}>{t('shortcuts.pill')}</span>
        </button>
        <div className="pill">
          <span>{t('common.version', { version: appVersion })}</span>
        </div>
      </footer>
      {showShortcuts && <ShortcutsGuideOverlay onClose={closeShortcuts} />}
    </div>
  );
}

export default App;
