// Root component. Screen switching is a small local useState — no
// react-navigation dependency — since apps/mobile only has four flat screens
// and no nested/back-stack navigation requirements (Simplicity First:
// AGENTS.md core principles). Mirrors the ScreenName union pattern already
// used by apps/desktop, scoped to the screens this app actually has.
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { HomeScreen } from './src/screens/HomeScreen';
import { LocalPlayScreen } from './src/screens/LocalPlayScreen';
import { OnlineScreen } from './src/screens/OnlineScreen';
import { AccountScreen } from './src/screens/AccountScreen';

export type Screen = 'home' | 'local' | 'online' | 'account';

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      {screen === 'home' && <HomeScreen onNavigate={setScreen} />}
      {screen === 'local' && <LocalPlayScreen onNavigate={setScreen} />}
      {screen === 'online' && <OnlineScreen onNavigate={setScreen} />}
      {screen === 'account' && <AccountScreen onNavigate={setScreen} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
