import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettingsStore } from './stores/settingsStore';
import { ErrorBoundary } from './components/ui';
import { AppSidebar } from './components/navigation/AppSidebar';
import { AppStatusBar } from './components/navigation/AppStatusBar';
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
import { SignOutDialog } from './components/auth/SignOutDialog';
import { useAuthScreenReset } from './hooks/useAuthScreenReset';
import { ViewAchievements } from './pages/AchievementsPage';
import { ViewRanking } from './pages/RankingPage';
import { ViewFriends } from './pages/FriendsPage';
import { ViewDeveloperAgents } from './pages/DeveloperAgentsPage';
import { AiBuilderScreen } from './pages/AiBuilderScreen';
import { TournamentPage } from './pages/TournamentPage';
import { LeaveTournamentDialog } from './components/tournament/LeaveTournamentDialog';
import { IncomingChallenge } from './components/challenge/IncomingChallenge';
import { ResultModal } from './components/game/ResultModal';
import { FlagModal } from './components/game/FlagModal';
import { useResign } from './hooks/useResign';
import { useAppearanceSync } from './hooks/useAppearanceSync';
import { useDeveloperMode } from './config/features';
import { agentTierFromId } from './config/aiAgents';
import { matchSeconds } from './utils/matchDuration';
import { DEFAULT_PLAYER_NAME } from './utils/playerName';
import { shouldConfirmLeavingTournament, shouldTeardownFinishedMatch } from './utils/gameNav';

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

  // Custom Python agents have no fixed difficulty id, so they always map to the
  // 'custom' (Neural Master) avatar; built-in agents resolve their tier from `aiAgentId`.
  const resultBotTier = mode === 'custom_agent' ? 'custom' : mode === 'ai' ? agentTierFromId(aiAgentId) : undefined;

  const xCaptures = game.sb.filter((s) => s.winner === 'X').length;
  const oCaptures = game.sb.filter((s) => s.winner === 'O').length;
  const movesCount = game.history.length;

  const { colorX: accentColor, colorO: oColor } = useSettingsStore();
  const isDeveloperMode = useDeveloperMode();
  const { t } = useTranslation();

  const { authChecked, session, isGuest, guestName } = useCurrentUser();

  const { profile, signIn, signUp, enterAsGuest, resetPasswordForEmail } = useUserStore();
  const loginOpen = useUserStore((s) => s.loginOpen);
  const closeLogin = useUserStore((s) => s.closeLogin);
  const signOutDialogOpen = useUserStore((s) => s.signOutDialogOpen);

  useAudioSync();

  const { matches, loading: matchesLoading } = useMatchHistory();

  // Non-blocking startup update check; failures are logged silently (see updaterStore).
  useEffect(() => {
    void useUpdaterStore.getState().checkForUpdate({ silent: true });
  }, []);

  useAppearanceSync();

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
    const [myName, botName] = botSide === 'X' ? [playerO, playerX] : [playerX, playerO];
    if (mode === 'ai' && customModelIr) {
      startCustomModelGame(myName, botName, customModelIr, timeControl);
    } else if (mode === 'ai' && aiAgentId) {
      startAiGame(myName, aiAgentId, timeControl);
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
      <AppSidebar
        screen={screen}
        expanded={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        ownProfile={viewingUserId === null}
        historyCount={matchesLoading ? null : matches.length}
        name={displayName}
        subtitle={eloLine}
        navigate={navigate}
        onViewProfile={navigateToProfile}
      />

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

      <AppStatusBar
        historyCount={matchesLoading ? null : matches.length}
        shortcutsOpen={showShortcuts}
        onToggleShortcuts={() => setShowShortcuts((open) => !open)}
      />
      {showShortcuts && <ShortcutsGuideOverlay onClose={closeShortcuts} />}
    </div>
  );
}

export default App;
