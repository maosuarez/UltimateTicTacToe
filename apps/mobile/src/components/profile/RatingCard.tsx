import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import type { RatingHistory } from '../../utils/ratingHistory';
import { Skeleton } from '../ui/Skeleton';
import { RatingLine } from './RatingLine';

interface Props {
  /** null until it is known. */
  rating: number | null;
  rank: number | null;
  /** `undefined` while the matches are loading or when they failed; null without rated ones. */
  history: RatingHistory | null | undefined;
  loading: boolean;
}

/** The player's rating and how it got there. */
export const RatingCard: FC<Props> = ({ rating, rank, history, loading }) => {
  const { t } = useTranslation();
  const recent = history?.recent ?? 0;
  const change = recent > 0 ? `+${recent}` : recent < 0 ? `−${-recent}` : '0';
  const facts = [
    { key: 'rank', value: rank === null ? '—' : `#${rank}`, label: t('profile.position') },
    { key: 'best', value: history === undefined || rating === null ? '—' : String(history?.best ?? rating), label: t('profile.best') },
  ];
  return (
    <View style={styles.card} accessibilityState={{ busy: loading }}>
      <Text style={styles.title}>{t('profile.yourElo')}</Text>
      <View style={styles.now}>
        {rating === null && loading ? <Skeleton width={110} height={44} /> : <Text style={styles.rating} maxFontSizeMultiplier={1.3}>{rating ?? '—'}</Text>}
        {history ? (
          <View style={styles.change} accessible accessibilityLabel={`${change} ${t('profile.lastMatches', { count: history.recentCount })}`}>
            <Text style={[styles.delta, { color: recent > 0 ? colors.green : recent < 0 ? colors.redHi : colors.text2 }]}>{change}</Text>
            <Text style={styles.label}>{t('profile.lastMatches', { count: history.recentCount })}</Text>
          </View>
        ) : null}
      </View>
      {history ? (
        <View accessible accessibilityRole="image" accessibilityLabel={t('profile.line', { from: history.points[0], to: history.points[history.points.length - 1], count: history.points.length - 1 })}>
          <RatingLine points={history.points} />
        </View>
      ) : history === null ? <Text style={styles.empty}>{t('profile.noRated')}</Text> : loading ? <Skeleton width="100%" height={96} radius={radii.md} /> : null}
      <View style={styles.facts}>
        {facts.map((f, i) => (
          <View key={f.key} style={[styles.fact, i > 0 && styles.divided]} accessible accessibilityLabel={`${f.label}: ${f.value}`}>
            <Text style={styles.value} maxFontSizeMultiplier={1.3}>{f.value}</Text>
            <Text style={styles.label}>{f.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, padding: 16, gap: 8 },
  title: { color: colors.text2, fontSize: 14, fontWeight: '600' },
  now: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  rating: { color: colors.text, fontSize: 46, lineHeight: 50, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  change: { alignItems: 'flex-end', paddingBottom: 4 },
  delta: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  empty: { color: colors.text2, fontSize: 14, lineHeight: 20, paddingVertical: 8 },
  facts: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.borderHi, paddingTop: 12, marginTop: 2 },
  fact: { flex: 1, alignItems: 'center', gap: 2 },
  divided: { borderLeftWidth: 1, borderLeftColor: colors.borderHi },
  value: { color: colors.text, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  label: { color: colors.text2, fontSize: 13 },
});
