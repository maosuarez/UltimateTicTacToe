import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { BOTS, type BotLevel } from '../../services/ai/bots';
import { LEVEL_COLOR } from '../../theme/botColors';
import { touchBox } from '../../theme/touch';
import { Icon } from '../ui/Icon';

interface Props {
  value: BotLevel;
  onChange: (level: BotLevel) => void;
}

/** The three rivals, side by side. */
export const BotPicker: FC<Props> = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('home.rival')}>
      {BOTS.map(({ level, name }) => (
        <Pressable
          key={level}
          style={({ pressed }) => [styles.bot, pressed && styles.pressed, level === value && styles.chosen]}
          onPress={() => onChange(level)}
          accessibilityRole="radio"
          accessibilityState={{ checked: level === value }}
        >
          <Icon name="cpu" size={26} color={LEVEL_COLOR[level]} />
          <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.3}>{name}</Text>
          <Text style={[styles.level, { color: LEVEL_COLOR[level] }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t(`bot.${level}`)}</Text>
        </Pressable>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  bot: { ...touchBox, flex: 1, alignItems: 'center', gap: 4, paddingVertical: 12, paddingHorizontal: 4, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg },
  pressed: { backgroundColor: colors.cardHi },
  chosen: { backgroundColor: colors.blueDim, borderColor: colors.blue },
  name: { color: colors.text, fontSize: 14, fontWeight: '600' },
  level: { fontSize: 12, fontWeight: '700' },
});
