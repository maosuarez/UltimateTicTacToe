// Ways to play, under a board that plays a game by itself.
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { touchBox } from '../theme/touch';
import { DemoBoard } from '../components/home/DemoBoard';
import { ModeCard } from '../components/home/ModeCard';
import { Icon } from '../components/ui/Icon';
import { useUserStore } from '../stores/userStore';
import type { Screen } from '../types/navigation.types';

interface HomeScreenProps {
  onNavigate: (screen: Screen) => void;
}

/** Key of what the Account link says: a sign-in hint only for someone with no account session (named guests and anonymous sessions included). */
function accountHint(checked: boolean, session: { isAnonymous: boolean } | null): string | null {
  if (!checked) return null;
  return session && !session.isAnonymous ? 'home.account.signedIn' : 'home.account.signIn';
}

export const HomeScreen: FC<HomeScreenProps> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const session = useUserStore((s) => s.session);
  const authChecked = useUserStore((s) => s.authChecked);
  const hint = accountHint(authChecked, session);
  // The board gives way on short screens so every way to play stays in view.
  const board = Math.round(Math.min(240, Math.max(130, height * 0.25)));
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <DemoBoard size={board} />
      <View style={{ alignItems: 'center' }}>
        <Text style={styles.title} accessibilityRole="header">Ultimate Tic Tac Toe</Text>
        <Text style={styles.subtitle}>{t('home.subtitle')}</Text>
      </View>

      <View style={styles.modes}>
        <ModeCard featured icon="cpu" title={t('home.ai.title')} body={t('home.ai.body')} onPress={() => onNavigate('ai')} />
        <ModeCard icon="globe" title={t('home.online.title')} body={t('home.online.body')} onPress={() => onNavigate('online')} />
        <ModeCard icon="users" title={t('home.local.title')} body={t('home.local.body')} onPress={() => onNavigate('local')} />
        <Pressable style={styles.account} onPress={() => onNavigate('account')} accessibilityRole="button">
          <Icon name="user" size={18} color={colors.text2} />
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.accountTitle}>{t('home.account.title')}</Text>
            {hint ? <Text style={styles.accountHint} testID="account-hint">{t(hint)}</Text> : null}
          </View>
        </Pressable>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 18, paddingHorizontal: 20, paddingVertical: 16 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  subtitle: { color: colors.text2, fontSize: 15, marginTop: 4, textAlign: 'center' },
  modes: { width: '100%', maxWidth: 420, gap: 10 },
  account: { ...touchBox, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingVertical: 4 },
  accountTitle: { color: colors.text, fontSize: 14, fontWeight: '600' },
  accountHint: { color: colors.text2, fontSize: 12 },
});
