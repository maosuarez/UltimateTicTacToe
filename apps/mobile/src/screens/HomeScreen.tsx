// One way to play is chosen at a time, under a board that plays a game by itself,
// and a single button starts it. The board takes the height the rest leaves, so
// nothing scrolls unless the system text is very large.
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { Screen } from '../types/navigation.types';
import { useGameStore } from '../stores/gameStore';
import { useHomeStore } from '../stores/homeStore';
import { useUserStore } from '../stores/userStore';
import { BOTS } from '../services/ai/bots';
import { BotPicker } from '../components/home/BotPicker';
import { DemoArea } from '../components/home/DemoArea';
import { ModePicker } from '../components/home/ModePicker';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { usePlayerName } from '../hooks/usePlayerName';
import { GUTTER, MAX_FORM } from '../theme/layout';
import { touchBox } from '../theme/touch';

interface HomeScreenProps {
  onNavigate: (screen: Screen) => void;
}

/** Key of what the Account button says: a sign-in hint only for someone with no account session (named guests and anonymous sessions included). */
function accountHint(checked: boolean, session: { isAnonymous: boolean } | null): string | null {
  if (!checked) return null;
  return session && !session.isAnonymous ? 'home.account.signedIn' : 'home.account.signIn';
}

export const HomeScreen: FC<HomeScreenProps> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const session = useUserStore((s) => s.session);
  const authChecked = useUserStore((s) => s.authChecked);
  const startAiGame = useGameStore((s) => s.startAiGame);
  const { mode, botLevel, setMode, setBotLevel } = useHomeStore();
  const playerName = usePlayerName();
  const hint = accountHint(authChecked, session);
  const bot = BOTS.find((b) => b.level === botLevel)!;

  const play = (): void => {
    if (mode === 'ai') startAiGame(playerName, botLevel);
    onNavigate(mode);
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} alwaysBounceVertical={false}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">Ultimate Tic Tac Toe</Text>
        <Pressable
          style={({ pressed }) => [styles.account, pressed && { backgroundColor: colors.cardHi }]}
          onPress={() => onNavigate('account')}
          accessibilityRole="button"
          accessibilityLabel={t('home.account.title')}
          accessibilityHint={hint ? t(hint) : undefined}
        >
          <Icon name="user" size={20} />
        </Pressable>
      </View>

      <DemoArea minHeight={110} />

      <View style={styles.choices}>
        <ModePicker value={mode} onChange={setMode} />
        <View style={styles.panel}>
          {mode === 'ai' ? <BotPicker value={botLevel} onChange={setBotLevel} /> : <Text style={styles.body}>{t(`home.${mode}.body`)}</Text>}
        </View>
        <Button
          label={t('home.play')}
          onPress={play}
          accessibilityLabel={mode === 'ai' ? t('ai.playLabel', { name: bot.name, level: t(`bot.${botLevel}`), description: t(`ai.${botLevel}`) }) : `${t('home.play')}, ${t(`home.${mode}.title`)}`}
        />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, gap: 14, paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', flexShrink: 1 },
  account: { ...touchBox, alignItems: 'center', borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderHi },
  choices: { width: '100%', maxWidth: MAX_FORM, alignSelf: 'center', gap: 14 },
  // As tall as the rivals, so the button stays put when the mode changes.
  panel: { minHeight: 98, justifyContent: 'center' },
  body: { color: colors.text2, fontSize: 15, lineHeight: 22, textAlign: 'center', paddingHorizontal: 12 },
});
