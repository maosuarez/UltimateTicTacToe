import { memo, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Player } from '@ultimate-tricki/types';
import { colors, radii } from '@ultimate-tricki/ui';
import { usePlayerTones } from '../../theme/playerTones';
import type { HistoryRow } from '../../utils/historyRows';
import { resultLabelText, type ResultTone } from '../../utils/matchResultText';
import { displayLocalName, displayPlayerName } from '../../utils/playerName';

const TONE_COLOR: Record<ResultTone, string> = { win: colors.green, loss: colors.redHi, draw: colors.text2, neutral: colors.text };

/** Narrower phones leave the room to the names. */
const NARROW = 360;

/** One player with their mark, on their side of the card; the one who lost is dimmed. */
const Side: FC<{ side: Player; name: string; level?: string; lost: boolean }> = ({ side, name, level, lost }) => {
  const { main, cell } = usePlayerTones()[side];
  const right = side === 'O';
  const size = useWindowDimensions().width < NARROW ? 28 : 36;
  return (
    <View style={[styles.side, right && styles.right]}>
      <View style={[styles.mark, { width: size, height: size, backgroundColor: cell }, lost && styles.lostMark]}>
        <Svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke={main} strokeWidth={3.2} strokeLinecap="round">
          {right ? <Circle cx={12} cy={12} r={8} /> : <Path d="M5 5l14 14M19 5L5 19" />}
        </Svg>
      </View>
      <View style={styles.names}>
        <Text style={[styles.name, right && styles.end, lost && styles.lost]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{name}</Text>
        {level ? <Text style={[styles.level, right && styles.end]} numberOfLines={1}>{level}</Text> : null}
      </View>
    </View>
  );
};

/** One finished match as a duel: X on the left, O on the right. */
export const MatchCard: FC<{ item: HistoryRow }> = memo(({ item }) => {
  const { t } = useTranslation();
  const show = (name: string): string => (item.mode !== 'online' ? displayLocalName(name, t) : displayPlayerName(name, t));
  const [x, o] = [show(item.x), show(item.o)];
  const moves = t('history.moves', { count: item.moves });
  const mode = t(`matchMode.${item.mode}`, { defaultValue: item.mode });
  const { label } = item;
  // With the same name on both sides only the mark tells who won.
  const result = label.kind === 'won' && x !== o ? t('history.nameWon', { name: show(label.name) }) : resultLabelText(label, t, show);
  const split = (name: string): { name: string; level?: string } => {
    const bot = item.mode === 'ai' ? /^(.+) \(([^()]+)\)$/.exec(name) : null;
    return bot ? { name: bot[1], level: bot[2] } : { name };
  };
  return (
    <View style={styles.card} accessible accessibilityLabel={`${t('history.rowLabel', { x, o, result, moves })}, ${mode}`}>
      <View style={styles.duel}>
        <Side side="X" {...split(x)} lost={item.winner === 'O'} />
        <Text style={styles.meta}>{t('common.vs')}</Text>
        <Side side="O" {...split(o)} lost={item.winner === 'X'} />
      </View>
      <View style={styles.foot}>
        <Text style={[styles.meta, styles.shrink]}>{t('history.cardMeta', { mode, moves })}</Text>
        <Text style={[styles.result, styles.shrink, { color: TONE_COLOR[item.tone] }]} numberOfLines={1}>{result}</Text>
      </View>
    </View>
  );
});
MatchCard.displayName = 'MatchCard';

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, paddingHorizontal: 12, paddingVertical: 11, gap: 10 },
  duel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  right: { flexDirection: 'row-reverse' },
  mark: { borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  lostMark: { opacity: 0.45 },
  names: { flex: 1 },
  name: { color: colors.text, fontSize: 14, fontWeight: '700' },
  lost: { color: colors.text3, fontWeight: '600' },
  level: { color: colors.text2, fontSize: 12 },
  end: { textAlign: 'right' },
  foot: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 9 },
  shrink: { flexShrink: 1 },
  meta: { color: colors.text2, fontSize: 13 },
  result: { fontSize: 14, fontWeight: '700' },
});
