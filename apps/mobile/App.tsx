// Root component. Screen switching is a small local useState — no
// react-navigation dependency — since apps/mobile only has four flat screens
// and no nested/back-stack navigation requirements (Simplicity First:
// AGENTS.md core principles). Mirrors the ScreenName union pattern already
// used by apps/desktop, scoped to the screens this app actually has.
import { StatusBar } from 'expo-status-bar';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaProvider, SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors } from '@ultimate-tricki/ui';
import { HomeScreen } from './src/screens/HomeScreen';
import { LocalPlayScreen } from './src/screens/LocalPlayScreen';
import { OnlineScreen } from './src/screens/OnlineScreen';
import { RankingScreen } from './src/screens/RankingScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { FriendsScreen } from './src/screens/FriendsScreen';
import { AchievementsScreen } from './src/screens/AchievementsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { IncomingChallenge } from './src/components/challenge/IncomingChallenge';
import { LiveMatchNotice } from './src/components/match/LiveMatchNotice';
import { AchievementToast } from './src/components/profile/AchievementToast';
import { TabBar } from './src/components/ui/TabBar';
import type { Screen } from './src/types/navigation.types';
import { LoginScreen } from './src/screens/LoginScreen';
import { useEffect } from 'react';
import { usePrefsStore } from './src/stores/prefsStore';
import { useOpeningStore } from './src/stores/opening.store';
import { useInitialLanguage } from './src/hooks/useInitialLanguage';
import { useFriendsLive } from './src/hooks/useFriendsLive';
import { useAchievementNews } from './src/hooks/useAchievementNews';
import { useLiveMatchWatch } from './src/hooks/useLiveMatchWatch';
import { useResumeActiveMatch } from './src/hooks/useResumeActiveMatch';
import { useAuthSession } from './src/hooks/useAuthSession';
import { useScreenHistory } from './src/hooks/useScreenHistory';
import { useAndroidBack } from './src/hooks/useAndroidBack';
import { runBackInterceptors } from './src/utils/backRegistry';
import { MAX_CONTENT } from './src/theme/layout';

export type { Screen };

const ALL_EDGES: Edge[] = ['top', 'bottom', 'left', 'right'];
const TOP_EDGES: Edge[] = ['top', 'left', 'right'];

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  // No text is drawn before the language is known, so nothing shows in the wrong one.
  const languageReady = useInitialLanguage();
  useEffect(() => {
    void usePrefsStore.getState().load();
    void useOpeningStore.getState().load();
  }, []);
  const { authChecked: authKnown, session, isGuest, signIn, signUp, enterAsGuest } = useAuthSession();
  const authChecked = authKnown && languageReady;
  const isAuthenticated = !!session || isGuest;
  useFriendsLive();
  const { screen, navigate: setScreen, back } = useScreenHistory(isGuest ? 'guest' : session?.userId ?? null);
  useAchievementNews();
  useLiveMatchWatch();
  useResumeActiveMatch(() => setScreen('online'));
  // Loading and login screens have nothing to go back to: the system closes the app.
  const goBack = (): boolean => runBackInterceptors() || back();
  useAndroidBack(authChecked && isAuthenticated, goBack);

  if (!authChecked) {
    return (
      <SafeAreaView style={[styles.root, styles.centered]} edges={ALL_EDGES}>
        <StatusBar style="light" />
        <ActivityIndicator color={colors.blue} />
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.root} edges={ALL_EDGES}>
        <StatusBar style="light" />
        <View testID="content-column" style={styles.column}>
          <LoginScreen
            onSignIn={async (identifier, password) => { await signIn(identifier, password); }}
            onSignUp={async (email, password, username) => { await signUp(email, password, username); }}
            onGuest={(name) => enterAsGuest(name)}
          />
        </View>
      </SafeAreaView>
    );
  }

  const showTabBar = screen !== 'local' && screen !== 'ai' && screen !== 'online' && screen !== 'quick';
  return (
    // With the tab bar, it pads the bottom inset itself so its background reaches the screen edge.
    <SafeAreaView style={styles.root} edges={showTabBar ? TOP_EDGES : ALL_EDGES}>
      <StatusBar style="light" />
      {/* The window and the tab bar's background fill the screen; screens stay in a centred column. */}
      <View testID="content-column" style={styles.column}>
        <LiveMatchNotice onContinued={() => setScreen('online')} />
        {screen === 'home' && <HomeScreen onNavigate={setScreen} />}
        {screen === 'local' && <LocalPlayScreen onNavigate={setScreen} />}
        {screen === 'ai' && <LocalPlayScreen key="ai" vsBot onNavigate={setScreen} />}
        {screen === 'online' && <OnlineScreen onNavigate={setScreen} />}
        {screen === 'quick' && <OnlineScreen key="quick" quick onNavigate={setScreen} />}
        {screen === 'ranking' && <RankingScreen onNavigate={setScreen} />}
        {screen === 'history' && <HistoryScreen onNavigate={setScreen} />}
        {screen === 'friends' && <FriendsScreen onNavigate={setScreen} />}
        {screen === 'achievements' && <AchievementsScreen onBack={goBack} onNavigate={setScreen} />}
        {screen === 'profile' && <ProfileScreen onNavigate={setScreen} />}
        <AchievementToast />
        <IncomingChallenge inMatch={screen === 'local' || screen === 'ai'} onAccepted={() => setScreen('online')} />
      </View>
      {showTabBar && <TabBar current={screen} onNavigate={setScreen} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: MAX_CONTENT,
    alignSelf: 'center',
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
