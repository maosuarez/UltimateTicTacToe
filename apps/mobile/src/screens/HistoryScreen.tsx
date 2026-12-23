import { useMemo, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, FlatList, StyleSheet, Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { Screen } from '../types/navigation.types';
import { useHomeStore } from '../stores/homeStore';
import { HistorySummary } from '../components/history/HistorySummary';
import { MatchCard } from '../components/history/MatchCard';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { useFormat } from '../hooks/useFormat';
import { useMatchHistory } from '../hooks/useMatchHistory';
import { filterRows, historyTotals, withDays, type HistoryFilter, type HistoryItem } from '../utils/historyView';
import { GUTTER } from '../theme/layout';

interface Props { onNavigate: (screen: Screen) => void }

export const HistoryScreen: FC<Props> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const format = useFormat();
  const { rows, pending, loading, error, retry } = useMatchHistory();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const setMode = useHomeStore((s) => s.setMode);
  const { items, totals } = useMemo(() => {
    const shown = filterRows(rows, filter);
    return { items: withDays(shown, new Date()), totals: historyTotals(shown, filter) };
  }, [rows, filter]);

  const play = (): void => {
    if (filter === 'all') { onNavigate('local'); return; }
    setMode(filter);
    onNavigate('home');
  };
  const empty = pending ? <EmptyState title={t('history.loading')} loading />
    : filter !== 'all' ? <EmptyState compact kind="replays" title={t(`history.emptyFilter.${filter}`)} actions={[{ label: t('history.play'), onPress: play, primary: true }]} />
      : error ? undefined : <EmptyState kind="replays" title={t('history.emptyTitle')} body={t('history.emptyBody')} actions={[{ label: t('history.play'), onPress: play, primary: true }]} />;

  const renderItem = ({ item }: { item: HistoryItem }) => (item.kind === 'match' ? <MatchCard item={item.row} /> : (
    <Text style={styles.day} accessibilityRole="header">{item.day === 'date' ? format.date(item.at) : t(`history.${item.day}`)}</Text>
  ));

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('history.title')} />
      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        // Local matches stay on screen whatever the cloud does; only the notice changes.
        ListHeaderComponent={
          <View style={styles.head}>
            {error ? <LoadFailed compact message={t('history.cloudFailed', { reason: t(error) })} onRetry={retry} retrying={loading} /> : null}
            {/* Totals wait for both sources: half of them would be wrong numbers. */}
            {!pending && rows.length > 0 ? <HistorySummary filter={filter} onFilter={setFilter} totals={totals} /> : null}
          </View>
        }
        ListEmptyComponent={empty}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  list: { flexGrow: 1, paddingHorizontal: GUTTER, paddingBottom: 16, gap: 8 },
  head: { gap: 8 },
  day: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 8 },
});
