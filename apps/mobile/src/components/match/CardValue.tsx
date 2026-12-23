import type { FC } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Player } from '@ultimate-tricki/types';
import { colors } from '@ultimate-tricki/ui';
import { Mark } from '../game/Mark';
import { formatClock } from '../online/styles';

const LOW_TIME = 30;

/** Time left; red once it is running out. */
export const ClockValue: FC<{ time: number; unlimited: boolean; active: boolean }> = ({ time, unlimited, active }) => {
  const low = !unlimited && time <= LOW_TIME;
  return (
    <View style={[styles.clock, low && styles.low]} testID={low ? 'clock-low' : 'clock'}>
      <Text style={[styles.value, (active || low) && styles.on]} maxFontSizeMultiplier={1.2}>{unlimited ? '∞' : formatClock(time)}</Text>
    </View>
  );
};

/** Sub-boards won, with the player's mark. */
export const ScoreValue: FC<{ side: Player; won: number; active: boolean }> = ({ side, won, active }) => (
  <View style={styles.score}>
    <Text style={[styles.value, active && styles.on]} maxFontSizeMultiplier={1.2}>{won}</Text>
    <Mark player={side} size={22} />
  </View>
);

const styles = StyleSheet.create({
  clock: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginRight: -8 },
  low: { backgroundColor: colors.redFill },
  score: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  value: { color: colors.text2, fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  on: { color: colors.text },
});
