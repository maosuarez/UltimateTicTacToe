import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MAX_BASE_MINUTES, MAX_INCREMENT_SECONDS, TIME_PRESETS, customTimeControl, formatTimeControl } from '@ultimate-tricki/game-core';
import type { TimeControl, TimeControlKey } from '@ultimate-tricki/types';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon, type IconName } from '../ui/Icon';
import { Stepper } from '../ui/Stepper';

/** What is chosen; the custom numbers are kept while another time is on. */
export interface TimeChoice { key: TimeControlKey; minutes: number; increment: number }

export const DEFAULT_TIME: TimeChoice = { key: 'blitz', minutes: 7, increment: 4 };

export const timeControlOf = ({ key, minutes, increment }: TimeChoice): TimeControl =>
  key === 'custom' ? customTimeControl(minutes, increment) : TIME_PRESETS[key];

const OPTIONS: ReadonlyArray<{ key: TimeControlKey; icon: IconName }> = [
  { key: 'blitz', icon: 'bolt' },
  { key: 'rapid', icon: 'clock' },
  { key: 'none', icon: 'infinity' },
  { key: 'custom', icon: 'sliders' },
];

interface Props {
  value: TimeChoice;
  onChange: (value: TimeChoice) => void;
}

/** The same times as web and desktop, and an editor for any other. */
export const TimeControlPicker: FC<Props> = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
    <View style={styles.picker}>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={t('online.timeControl')}>
        {OPTIONS.map(({ key, icon }) => {
          const chosen = key === value.key;
          // The time in numbers; without a clock there is none to show.
          const time = key === 'none' ? t('online.time.noneBody') : formatTimeControl(timeControlOf({ ...value, key }));
          return (
            <Pressable
              key={key}
              style={({ pressed }) => [styles.option, pressed && styles.pressed, chosen && styles.chosen]}
              onPress={() => onChange({ ...value, key })}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              accessibilityLabel={`${t(`online.time.${key}`)}. ${time}`}
            >
              <Icon name={icon} size={22} color={chosen ? colors.blueHi : colors.text2} />
              <View style={styles.text}>
                <Text style={styles.title} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t(`online.time.${key}`)}</Text>
                <Text style={styles.body} numberOfLines={1} maxFontSizeMultiplier={1.3}>{time}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {value.key === 'custom' ? (
        <View style={styles.editor}>
          <Stepper label={t('online.time.minutes')} value={value.minutes} min={1} max={MAX_BASE_MINUTES} onChange={(minutes) => onChange({ ...value, minutes })} lessLabel={t('online.time.lessMinutes')} moreLabel={t('online.time.moreMinutes')} />
          <Stepper label={t('online.time.increment')} value={value.increment} min={0} max={MAX_INCREMENT_SECONDS} onChange={(increment) => onChange({ ...value, increment })} lessLabel={t('online.time.lessIncrement')} moreLabel={t('online.time.moreIncrement')} />
        </View>
      ) : <Text style={styles.hint}>{t(`online.time.${value.key}Hint`)}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  picker: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  // Two to a row: the basis leaves room for the gap, and growing fills the rest.
  option: { ...touchBox, flexBasis: '45%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 12, minHeight: 64, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg },
  pressed: { backgroundColor: colors.cardHi },
  chosen: { backgroundColor: colors.blueDim, borderColor: colors.blue },
  text: { flex: 1 },
  title: { color: colors.text, fontSize: 15, fontWeight: '600' },
  body: { color: colors.text2, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  hint: { color: colors.text2, fontSize: 13, lineHeight: 18 },
  editor: { flexDirection: 'row', gap: 10 },
});
