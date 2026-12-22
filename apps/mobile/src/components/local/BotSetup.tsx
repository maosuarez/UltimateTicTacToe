import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { BOTS, type BotLevel } from '../../services/ai/bots';
import { useMyUsername } from '../../hooks/useMyUsername';
import { useUserStore } from '../../stores/userStore';
import { DEFAULT_NAME_X } from '../../utils/playerName';
import { touchBox } from '../../theme/touch';
import { FormScreen } from '../ui/FormScreen';
import { BackLink } from '../ui/BackLink';
import { Icon } from '../ui/Icon';
import { onlineStyles as s } from '../online/styles';

interface Props {
  onStart: (playerName: string, level: BotLevel) => void;
  onHome: () => void;
}

const LEVEL_COLOR: Record<BotLevel, string> = { easy: colors.green, medium: colors.amber, hard: colors.redHi };

/** Choice of rival: a tap on a bot starts the game. */
export const BotSetup: FC<Props> = ({ onStart, onHome }) => {
  const { t } = useTranslation();
  const guestName = useUserStore((u) => u.guestName);
  const me = useMyUsername();
  const playerName = guestName || (me.status === 'ready' && me.username) || DEFAULT_NAME_X;
  return (
    <FormScreen contentStyle={[s.center, { gap: 20, padding: 24 }]}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Text style={s.h1} accessibilityRole="header">{t('ai.title')}</Text>
        <Text style={styles.subtitle}>{t('ai.subtitle')}</Text>
      </View>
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
      <BackLink label={t('local.backHome')} onPress={onHome} />
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  subtitle: { color: colors.text2, fontSize: 14, textAlign: 'center' },
  list: { width: '100%', maxWidth: 420, gap: 12 },
  bot: {
    ...touchBox,
    justifyContent: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
  },
  pressed: { backgroundColor: colors.cardHi, borderColor: colors.blue },
  level: { fontSize: 13, fontWeight: '700' },
  description: { color: colors.text2, fontSize: 13 },
});
