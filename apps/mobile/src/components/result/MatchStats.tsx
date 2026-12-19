import type { FC } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { formatDuration } from '../../utils/matchSummary';

export interface MatchStatsData {
  moves: number;
  boardsX: number;
  boardsO: number;
  durationSeconds: number;
}

/** Moves, boards won by each side and duration, the same four figures as the web and desktop result. */
export const MatchStats: FC<MatchStatsData> = ({ moves, boardsX, boardsO, durationSeconds }) => {
  const stats = [
    { label: 'Moves', value: String(moves) },
    { label: 'Boards X', value: String(boardsX) },
    { label: 'Boards O', value: String(boardsO) },
    { label: 'Duration', value: formatDuration(durationSeconds) },
  ];
  return (
    <View style={styles.row}>
      {stats.map((s) => (
        <View key={s.label} style={styles.tile} accessible accessibilityLabel={`${s.label}: ${s.value === '--:--' ? 'unknown' : s.value}`}>
          <Text style={styles.value}>{s.value}</Text>
          <Text style={styles.label}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  tile: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md },
  value: { color: colors.text, fontSize: 18, fontWeight: '700' },
  label: { color: colors.text3, fontSize: 11 },
});
