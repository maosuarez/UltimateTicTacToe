// One way to play is chosen at a time, under a small still board, and a single
// button, which says what it starts, starts it. On tall screens the choices take
// the height the board leaves; on short ones they sit side by side.
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { TIME_PRESETS, formatTimeControl, timed } from '@ultimate-tricki/game-core';
import type { Screen } from '../types/navigation.types';
import { useGameStore } from '../stores/gameStore';
import { useHomeStore } from '../stores/homeStore';
import { useLiveMatchStore } from '../stores/liveMatch.store';
import { useUserStore } from '../stores/userStore';
import { BOTS } from '../services/ai/bots';
import { BotPicker } from '../components/home/BotPicker';
import { BrandHeader } from '../components/home/BrandHeader';
import { DemoArea } from '../components/home/DemoArea';
import { LocalNames } from '../components/home/LocalNames';
import { ModePicker } from '../components/home/ModePicker';
import { OnlinePicker } from '../components/home/OnlinePicker';
import { Button } from '../components/ui/Button';
import { FormScreen } from '../components/ui/FormScreen';
import { useMyAvatar } from '../hooks/useMatchProfiles';
import { usePlayerName } from '../hooks/usePlayerName';
import { DEFAULT_NAME_O, DEFAULT_NAME_X } from '../utils/playerName';
import { GUTTER, MAX_FORM } from '../theme/layout';

interface HomeScreenProps {
  onNavigate: (screen: Screen) => void;
}

/** Height, without the system bars, from which the choices fit one per row under the smallest board. */
const TALL = 660;

/** Key of what the Account button says: a sign-in hint only for someone with no account session (named guests and anonymous sessions included). */
function accountHint(checked: boolean, session: { isAnonymous: boolean } | null): string | null {
  if (!checked) return null;
  return session && !session.isAnonymous ? 'home.account.signedIn' : 'home.account.signIn';
}

export const HomeScreen: FC<HomeScreenProps> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const session = useUserStore((s) => s.session);
  const authChecked = useUserStore((s) => s.authChecked);
  const { startAiGame, startLocalGame } = useGameStore.getState();
  const { mode, botLevel, onlineChoice, localNames, setMode, setBotLevel, setOnlineChoice, setLocalName } = useHomeStore();
  const playerName = usePlayerName();
  const avatar = useMyAvatar();
  const { height } = useSafeAreaFrame();
  const { top, bottom } = useSafeAreaInsets();
  const rows = height - top - bottom >= TALL;
  const hint = accountHint(authChecked, session);
  const bot = BOTS.find((b) => b.level === botLevel)!;
  const [x, o] = [localNames.X.trim(), localNames.O.trim()];

  const start = {
    ai: {
      label: t('home.playAgainst', { name: bot.name }),
      spoken: t('ai.playLabel', { name: bot.name, level: t(`bot.${botLevel}`), description: t(`ai.${botLevel}`) }),
      run: () => { startAiGame(playerName, botLevel); onNavigate('ai'); },
    },
    online: {
      label: t('home.online.play', { name: t(`home.online.${onlineChoice}`), time: formatTimeControl(TIME_PRESETS[onlineChoice]) }),
      spoken: undefined,
      run: () => onNavigate('quick'),
    },
    local: {
      label: x || o ? t('home.local.play', { x: x || t('players.defaultX'), o: o || t('players.defaultO') }) : t('home.local.playUnnamed'),
      spoken: undefined,
      run: () => { startLocalGame(x || DEFAULT_NAME_X, o || DEFAULT_NAME_O, timed(300)); onNavigate('local'); },
    },
  }[mode];
  /** Nothing starts while the account is playing on another device. */
  const play = async (): Promise<void> => {
    const live = useLiveMatchStore.getState();
    if (mode === 'online' ? !(await live.blockNewMatch()) : !live.isBlocked()) start.run();
  };

  return (
    <FormScreen
      header={<BrandHeader onAccount={() => onNavigate('profile')} accountHint={hint ? t(hint) : undefined} avatarUrl={avatar} userId={session?.userId} />}
      contentStyle={styles.content}
      footer={<Button label={start.label} onPress={() => void play()} accessibilityLabel={start.spoken} />}
    >
      {/* With the keyboard open the names need the room more than the board does. */}
      <DemoArea still max={rows ? 240 : 210} minHeight={mode === 'local' ? 0 : 110} />
      <View style={styles.choices}>
        <ModePicker value={mode} onChange={setMode} />
        <View style={[styles.panel, { minHeight: rows ? 236 : 98 }]}>
          {mode === 'ai' && <BotPicker value={botLevel} onChange={setBotLevel} rows={rows} />}
          {mode === 'online' && <OnlinePicker value={onlineChoice} onChange={setOnlineChoice} onCustom={() => onNavigate('online')} rows={rows} />}
          {mode === 'local' && <LocalNames names={localNames} onChange={setLocalName} rows={rows} />}
        </View>
      </View>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  content: { gap: 14, paddingHorizontal: GUTTER, paddingTop: 6 },
  choices: { flexGrow: 1, width: '100%', maxWidth: MAX_FORM, alignSelf: 'center', gap: 14 },
  // The same height for every way to play, so nothing moves when it changes.
  panel: { flexGrow: 1 },
});
