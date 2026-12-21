import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { UNLIMITED, timed } from '@ultimate-tricki/game-core';
import type { TimeControl } from '@ultimate-tricki/types';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { onlineStyles as s } from './styles';

export interface TimeControlOption {
  key: string;
  /** i18n key of its name. */
  label: string;
  timeControl: TimeControl;
}

export const TIME_CONTROLS: TimeControlOption[] = [
  { key: 'blitz', label: 'online.blitz', timeControl: timed(300) },
  { key: 'rapid', label: 'online.rapid', timeControl: timed(600) },
  { key: 'none', label: 'online.none', timeControl: UNLIMITED },
];

interface Props {
  value: string;
  onChange: (option: TimeControlOption) => void;
}

export const TimeControlPicker: FC<Props> = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
  <View style={{ gap: 6 }}>
    <Text style={s.label}>{t('online.timeControl')}</Text>
    <View style={styles.row}>
      {TIME_CONTROLS.map((o) => {
        const active = o.key === value;
        return (
          <Pressable key={o.key} style={[styles.chip, active && styles.chipActive]} onPress={() => onChange(o)} accessibilityRole="radio" accessibilityState={{ selected: active }}>
            <Text style={[styles.chipText, active && { color: colors.text }]}>{t(o.label)}</Text>
          </Pressable>
        );
      })}
    </View>
  </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  chip: { ...touchBox, flex: 1, paddingVertical: 10, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, alignItems: 'center' },
  chipActive: { borderColor: colors.blue, backgroundColor: colors.blueDim },
  chipText: { color: colors.text2, fontSize: 12, fontWeight: '600' },
});
