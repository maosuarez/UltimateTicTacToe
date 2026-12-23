import { memo, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useFormat } from '../../hooks/useFormat';
import type { RankingEntry } from '../../types/api.types';
import { Avatar } from '../ui/Avatar';

/** One player of the ladder, below the podium. */
export const RankingRow: FC<{ entry: RankingEntry; mine: boolean }> = memo(({ entry, mine }) => {
  const { t } = useTranslation();
  const format = useFormat();
  const { profile, stats, rank } = entry;
  const name = profile.displayName || profile.username;
  const played = { count: stats.totalMatches, percent: format.percent(stats.totalMatches > 0 ? stats.wins / stats.totalMatches : 0) };
  return (
    <View style={[styles.row, mine && styles.mine]} accessible accessibilityLabel={`${rank}. ${name}, ${profile.rating}, ${t('ranking.meta', played)}`} accessibilityState={{ selected: mine }}>
      <Text style={styles.rank} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{rank}</Text>
      <Avatar name={name} userId={profile.id} avatarUrl={profile.avatarUrl} size={40} />
      <View style={styles.who}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.meta} numberOfLines={1}>{t('ranking.metaShort', played)}</Text>
      </View>
      <Text style={styles.rating}>{profile.rating}</Text>
    </View>
  );
});
RankingRow.displayName = 'RankingRow';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 11 },
  mine: { borderColor: colors.blue, backgroundColor: '#1A2538' },
  rank: { width: 32, textAlign: 'center', color: colors.text2, fontWeight: '700', fontSize: 16, fontVariant: ['tabular-nums'] },
  who: { flex: 1 },
  name: { color: colors.text, fontWeight: '600', fontSize: 16 },
  meta: { color: colors.text2, fontSize: 13, marginTop: 2 },
  rating: { color: colors.text, fontWeight: '700', fontSize: 18, fontVariant: ['tabular-nums'] },
});
