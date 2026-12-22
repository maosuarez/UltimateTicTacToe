import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useMatchHistory } from '../../hooks/useMatchHistory';
import { touchLink } from '../../theme/touch';
import type { Screen } from '../../types/navigation.types';
import { MatchRow } from '../history/MatchRow';
import { EmptyState } from '../ui/EmptyState';
import { LoadFailed } from '../ui/LoadFailed';
import { Reveal } from '../ui/Reveal';
import { Skeleton } from '../ui/Skeleton';

// What fits without scrolling on a small phone and on the others; History has the rest.
const SHORT_WINDOW = 700;
const shownFor = (height: number): number => (height < SHORT_WINDOW ? 2 : 3);

/** The latest matches of History, with a way to the rest. */
export const RecentMatches: FC<{ onNavigate: (screen: Screen) => void }> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const { rows, pending, loading, error, retry } = useMatchHistory();
  // Rows wait for both sources, so they come in together instead of pushing each other around.
  const waiting = pending && !error;
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">{t('account.recentMatches')}</Text>
        {!waiting && rows.length > 0 ? (
          <Pressable style={styles.all} onPress={() => onNavigate('history')} accessibilityRole="button">
            <Text style={styles.allText}>{t('account.seeAll')}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <LoadFailed compact message={t('history.cloudFailed', { reason: t(error) })} onRetry={retry} retrying={loading} /> : null}
      {waiting ? (
        <View style={styles.list} accessible accessibilityLabel={t('history.loading')}>
          {[0, 1, 2].map((i) => <Skeleton key={i} width="100%" height={64} radius={radii.md} />)}
        </View>
      ) : rows.length > 0 ? (
        <View style={styles.list}>
          {rows.slice(0, shownFor(height)).map((row, i) => <Reveal key={row.key} order={i}><MatchRow item={row} /></Reveal>)}
        </View>
      ) : error ? null : (
        <Reveal><EmptyState compact kind="replays" title={t('history.emptyTitle')} body={t('history.emptyBody')} actions={[{ label: t('history.play'), onPress: () => onNavigate('home'), primary: true }]} /></Reveal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  section: { gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  title: { color: colors.text, fontSize: 18, fontWeight: '600', flexShrink: 1 },
  all: { ...touchLink },
  allText: { color: colors.blueHi, fontSize: 14, fontWeight: '600' },
  list: { gap: 8 },
});
