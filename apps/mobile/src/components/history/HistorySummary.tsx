import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { usePlayerTones } from '../../theme/playerTones';
import { touchBox } from '../../theme/touch';
import { HISTORY_FILTERS, type HistoryFilter, type HistoryTotals } from '../../utils/historyView';

interface Props {
  filter: HistoryFilter;
  onFilter: (filter: HistoryFilter) => void;
  totals: HistoryTotals;
}

/** The filter as the tabs of a folder: the numbers inside belong to the open one. */
export const HistorySummary: FC<Props> = ({ filter, onFilter, totals }) => {
  const { t } = useTranslation();
  const tones = usePlayerTones();
  const local = filter === 'local';
  const parts = [
    { key: 'left', count: totals.left, label: local ? t('history.sideWins', { side: 'X' }) : t('history.wins'), color: local ? tones.X.text : colors.green, bar: local ? tones.X.text : colors.green },
    { key: 'draws', count: totals.draws, label: t('history.draws'), color: colors.text, bar: colors.text3 },
    { key: 'right', count: totals.right, label: local ? t('history.sideWins', { side: 'O' }) : t('history.losses'), color: local ? tones.O.text : colors.redHi, bar: local ? tones.O.text : colors.redHi },
  ];
  return (
    <View style={styles.card}>
      <View style={styles.tabs} accessibilityRole="tablist" accessibilityLabel={t('history.filter.label')}>
        {HISTORY_FILTERS.map((f) => {
          const open = f === filter;
          return (
            <Pressable key={f} style={({ pressed }) => [styles.tab, open && styles.open, pressed && styles.pressed]} onPress={() => onFilter(f)} accessibilityRole="tab" accessibilityState={{ selected: open }}>
              <Text style={[styles.tabText, open && { color: colors.text }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t(`history.filter.${f}`)}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.body} accessibilityLiveRegion="polite">
        <Text style={styles.played}>{t('history.count', { count: totals.played })}</Text>
        <View style={styles.numbers}>
          {parts.map((p) => (
            <View key={p.key} style={styles.number} accessible accessibilityLabel={`${p.label}: ${p.count}`} testID={`history-${p.key}`}>
              <Text style={[styles.count, { color: p.color }]} maxFontSizeMultiplier={1.3}>{p.count}</Text>
              <Text style={styles.label} numberOfLines={1}>{p.label}</Text>
            </View>
          ))}
        </View>
        {parts.some((p) => p.count > 0) ? (
          <View style={styles.bar}>
            {parts.map((p) => (p.count > 0 ? <View key={p.key} style={[styles.part, { flex: p.count, backgroundColor: p.bar }]} /> : null))}
          </View>
        ) : null}
        {totals.locals > 0 ? <Text style={styles.note}>{t('history.localNote', { count: totals.locals })}</Text> : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, overflow: 'hidden' },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface },
  tab: { ...touchBox, flex: 1, alignItems: 'center', borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg },
  open: { backgroundColor: colors.card },
  pressed: { opacity: 0.7 },
  tabText: { color: colors.text2, fontSize: 14, fontWeight: '700' },
  body: { padding: 14, gap: 11 },
  played: { color: colors.text, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  numbers: { flexDirection: 'row' },
  number: { flex: 1, alignItems: 'center' },
  count: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  label: { color: colors.text2, fontSize: 13 },
  bar: { flexDirection: 'row', gap: 4, height: 8 },
  part: { borderRadius: 4 },
  note: { color: colors.text2, fontSize: 13, textAlign: 'center' },
});
