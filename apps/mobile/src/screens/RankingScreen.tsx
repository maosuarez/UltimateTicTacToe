import { useCallback, useState, type FC, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { supabaseService, isSupabaseConfigured } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { Podium } from '../components/ranking/Podium';
import { RankingRow } from '../components/ranking/RankingRow';
import type { Screen } from '../types/navigation.types';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';
import { GUTTER } from '../theme/layout';
import type { RankingEntry } from '../types/api.types';

/** The podium is the first item of the list, so it scrolls and is seen like any row. */
type Item = { key: string; entries: RankingEntry[] };

const VIEWABLE = { itemVisiblePercentThreshold: 60 };

interface Props { onNavigate: (screen: Screen) => void }

export const RankingScreen: FC<Props> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const myId = useUserStore((s) => (s.isGuest || s.session?.isAnonymous ? undefined : s.session?.userId));
  const { data, loading, error, retry } = useAsyncData(() => supabaseService.stats.getGlobalRanking(50), isSupabaseConfigured());
  const mine = useAsyncData(() => supabaseService.stats.getRankingEntry(myId ?? ''), isSupabaseConfigured() && myId !== undefined, [myId]);
  // null until the list says what is on screen, so the own row does not flash.
  const [seen, setSeen] = useState<RankingEntry[] | null>(null);
  const onSeen = useCallback(({ viewableItems }: { viewableItems: Array<{ item: Item }> }) => setSeen(viewableItems.flatMap((v) => v.item.entries)), []);

  const items: Item[] = data && data.length > 0 ? [{ key: 'podium', entries: data.slice(0, 3) }, ...data.slice(3).map((e) => ({ key: e.profile.id, entries: [e] }))] : [];
  const me = data?.find((e) => e.profile.id === myId) ?? mine.data;
  const away = me != null && items.length > 0 && seen !== null && !seen.some((e) => e.profile.id === myId);

  const renderItem = ({ item }: { item: Item }): ReactElement =>
    item.key === 'podium' ? <Podium top={item.entries} myId={myId} /> : <RankingRow entry={item.entries[0]} mine={item.key === myId} />;

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('ranking.title')} subtitle={t('ranking.subtitle')} />
      {!isSupabaseConfigured() ? (
        <EmptyState title={t('ranking.unavailableTitle')} body={t('ranking.unavailableBody')} />
      ) : data === null ? (
        loading ? <EmptyState title={t('ranking.loading')} loading /> : <LoadFailed message={error ? t(error) : ''} onRetry={retry} retrying={loading} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.key}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onViewableItemsChanged={onSeen}
          viewabilityConfig={VIEWABLE}
          // A failed refresh keeps the ladder on screen.
          ListHeaderComponent={error ? <LoadFailed compact message={t(error)} onRetry={retry} retrying={loading} /> : undefined}
          ListEmptyComponent={<EmptyState kind="friends" title={t('ranking.emptyTitle')} body={t('ranking.emptyBody')} actions={[{ label: t('ranking.playOnline'), onPress: () => onNavigate('online'), primary: true }]} />}
        />
      )}
      {away ? <View style={styles.own} testID="own-place"><RankingRow entry={me} mine /></View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  list: { flexGrow: 1, paddingHorizontal: GUTTER, paddingBottom: 16, gap: 8 },
  own: { paddingHorizontal: GUTTER, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
});
