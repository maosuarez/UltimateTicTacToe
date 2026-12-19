// Game-mode selection. Per the ai-engine spec's "Desktop-Only Availability"
// requirement and the mobile-native spec's "No AI Opponent on Mobile"
// requirement, this list intentionally offers only Local PvP and Online
// Multiplayer — no AI/difficulty option exists anywhere in apps/mobile.
import type { FC } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../theme/touch';
import { useUserStore } from '../stores/userStore';
import type { Screen } from '../types/navigation.types';

interface HomeScreenProps {
  onNavigate: (screen: Screen) => void;
}

/** What the Account card says: a sign-in hint only for someone with no account session (named guests and anonymous sessions included). */
function accountHint(checked: boolean, session: { isAnonymous: boolean } | null): string | null {
  if (!checked) return null;
  return session && !session.isAnonymous ? 'View your account and saved matches.' : 'Sign in to save match history to the cloud.';
}

export const HomeScreen: FC<HomeScreenProps> = ({ onNavigate }) => {
  const session = useUserStore((s) => s.session);
  const authChecked = useUserStore((s) => s.authChecked);
  const hint = accountHint(authChecked, session);
  return (
    <View style={styles.page}>
      <View style={{ alignItems: 'center' }}>
        <Text style={styles.title}>Ultimate Tic Tac Toe</Text>
        <Text style={styles.subtitle}>Choose how you want to play.</Text>
      </View>

      <View style={styles.modeGrid}>
        <Pressable style={styles.card} onPress={() => onNavigate('local')} accessibilityRole="button">
          <Text style={styles.cardTitle}>Local PvP</Text>
          <Text style={styles.cardBody}>Two players, one device — pass it to take turns.</Text>
        </Pressable>

        <Pressable style={styles.card} onPress={() => onNavigate('online')} accessibilityRole="button">
          <Text style={styles.cardTitle}>Online Multiplayer</Text>
          <Text style={styles.cardBody}>Create or join a room and play against another device.</Text>
        </Pressable>

        <Pressable style={styles.card} onPress={() => onNavigate('account')} accessibilityRole="button">
          <Text style={styles.cardTitle}>Account</Text>
          {hint ? <Text style={styles.cardBody} testID="account-hint">{hint}</Text> : null}
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
    padding: 24,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.text2,
    fontSize: 15,
    marginTop: 8,
  },
  modeGrid: {
    width: '100%',
    maxWidth: 360,
    gap: 12,
  },
  card: {
    ...touchBox,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 16,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '600',
  },
  cardBody: {
    color: colors.text2,
    fontSize: 14,
    marginTop: 6,
  },
});
