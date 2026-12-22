import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { BOTS, type BotLevel } from '../../services/ai/bots';
import { usePlayerName } from '../../hooks/usePlayerName';
import { LEVEL_COLOR } from '../../theme/botColors';
import { GUTTER, MAX_FORM } from '../../theme/layout';
import { touchBox } from '../../theme/touch';
import { DemoArea } from '../home/DemoArea';
import { FormScreen } from '../ui/FormScreen';
import { Icon } from '../ui/Icon';
import { ScreenHeader } from '../ui/ScreenHeader';
import { onlineStyles as s } from '../online/styles';

interface Props {
  onStart: (playerName: string, level: BotLevel) => void;
  onHome: () => void;
}

/** Choice of rival: a tap on a bot starts the game. */
export const BotSetup: FC<Props> = ({ onStart, onHome }) => {
  const { t } = useTranslation();
  const playerName = usePlayerName();
  return (
    <FormScreen
      header={<ScreenHeader title={t('ai.title')} subtitle={t('ai.subtitle')} onBack={onHome} backLabel={t('local.backHome')} />}
      contentStyle={styles.content}
    >
      <DemoArea />
      <View style={styles.list}>
        {BOTS.map(({ level, name }) => {
          const [levelName, description] = [t(`bot.${level}`), t(`ai.${level}`)];
          return (
            <Pressable
              key={level}
              style={({ pressed }) => [styles.bot, pressed && styles.pressed]}
              onPress={() => onStart(playerName, level)}
              accessibilityRole="button"
              accessibilityLabel={t('ai.playLabel', { name, level: levelName, description })}
            >
              <Icon name="cpu" size={30} color={LEVEL_COLOR[level]} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={s.row}>
                  <Text style={s.h2}>{name}</Text>
                  <Text style={[styles.level, { color: LEVEL_COLOR[level] }]}>{levelName}</Text>
                </View>
                <Text style={styles.description}>{description}</Text>
              </View>
              <Icon name="chev-r" size={20} color={colors.text3} />
            </Pressable>
          );
        })}
      </View>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  content: { gap: 16, paddingHorizontal: GUTTER, paddingBottom: 16 },
  list: { width: '100%', maxWidth: MAX_FORM, alignSelf: 'center', gap: 12 },
  bot: { ...touchBox, justifyContent: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg },
  pressed: { backgroundColor: colors.cardHi, borderColor: colors.blue },
  level: { fontSize: 14, fontWeight: '700' },
  description: { color: colors.text2, fontSize: 14, lineHeight: 20 },
});
