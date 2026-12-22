import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const stats = [
    { label: t('result.moves'), value: String(moves) },
    { label: t('result.boardsX'), value: String(boardsX) },
    { label: t('result.boardsO'), value: String(boardsO) },
    { label: t('result.duration'), value: formatDuration(durationSeconds) },
  ];
  return (
    <View style={styles.row}>
      {stats.map((s) => (
        <View key={s.label} style={styles.tile} accessible accessibilityLabel={t('result.statLabel', { label: s.label, value: s.value === '--:--' ? t('format.unknownDuration') : s.value })}>
          <Text style={styles.value}>{s.value}</Text>
          <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  tile: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md },
  value: { color: colors.text, fontSize: 18, fontWeight: '700' },
  label: { color: colors.text2, fontSize: 12 },
});
