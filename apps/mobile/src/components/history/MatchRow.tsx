import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useFormat } from '../../hooks/useFormat';
import type { HistoryRow } from '../../utils/historyRows';
import { resultLabelText, type ResultTone } from '../../utils/matchResultText';
import { displayLocalName, displayPlayerName } from '../../utils/playerName';

const TONE_COLOR: Record<ResultTone, string> = { win: colors.green, loss: colors.redHi, draw: colors.text2, neutral: colors.text2 };

/** One finished match, wherever matches are listed. */
export const MatchRow: FC<{ item: HistoryRow }> = ({ item }) => {
  const { t } = useTranslation();
  const format = useFormat();
  const show = (name: string): string => (item.mode !== 'online' ? displayLocalName(name, t) : displayPlayerName(name, t));
  const [x, o] = [show(item.x), show(item.o)];
  const result = resultLabelText(item.label, t, show);
  const moves = t('history.moves', { count: item.moves });
  return (
    <View style={styles.row} accessible accessibilityLabel={t('history.rowLabel', { x, o, result, moves })}>
      <View style={{ flex: 1 }}>
        <Text style={styles.players} numberOfLines={1}>
          <Text style={{ color: colors.blueHi }}>{x}</Text> {t('common.vs')} <Text style={{ color: colors.redHi }}>{o}</Text>
        </Text>
        <Text style={styles.meta}>{t('history.meta', { mode: t(`matchMode.${item.mode}`, { defaultValue: item.mode }), moves, date: format.date(item.at) })}</Text>
      </View>
      <Text style={[styles.result, { color: TONE_COLOR[item.tone] }]}>{result}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12 },
  players: { color: colors.text, fontSize: 15, fontWeight: '600' },
  meta: { color: colors.text2, fontSize: 13, marginTop: 3 },
  // A long result wraps in its own column instead of cutting the names.
  result: { maxWidth: 92, textAlign: 'right', fontWeight: '700', fontSize: 14 },
});
