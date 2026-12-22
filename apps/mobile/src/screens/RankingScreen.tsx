import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService, isSupabaseConfigured } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { useFormat } from '../hooks/useFormat';
import { Avatar } from '../components/ui/Avatar';
import type { Screen } from '../types/navigation.types';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';
import { GUTTER } from '../theme/layout';
import type { RankingEntry } from '../types/api.types';

const MEDAL = ['#F59E0B', '#A1A1AA', '#B45309'];

interface Props { onNavigate: (screen: Screen) => void }

export const RankingScreen: FC<Props> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const format = useFormat();
  const myId = useUserStore((s) => s.session?.userId);
  const { data, loading, error, retry } = useAsyncData(() => supabaseService.stats.getGlobalRanking(50), isSupabaseConfigured());

  const renderItem = ({ item }: { item: RankingEntry }): React.ReactElement => {
    const { profile, stats, rank } = item;
    const winRate = stats.totalMatches > 0 ? Math.round((stats.wins / stats.totalMatches) * 100) : 0;
    return (
      <View style={[styles.row, profile.id === myId && styles.me]}>
        <Text style={[styles.rank, rank <= 3 && { color: MEDAL[rank - 1] }]}>{rank}</Text>
        <Avatar name={profile.displayName || profile.username} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{profile.displayName || profile.username}</Text>
          <Text style={styles.meta}>{t('ranking.meta', { count: stats.totalMatches, percent: format.percent(winRate / 100) })}</Text>
        </View>
        <Text style={styles.rating}>{profile.rating}</Text>
      </View>
    );
  };

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('ranking.title')} subtitle={t('ranking.subtitle')} />
      {!isSupabaseConfigured() ? (
        <EmptyState title={t('ranking.unavailableTitle')} body={t('ranking.unavailableBody')} />
      ) : data === null ? (
        loading ? <EmptyState title={t('ranking.loading')} loading /> : <LoadFailed message={error ? t(error) : ''} onRetry={retry} retrying={loading} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(e) => e.profile.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          // A failed refresh keeps the ladder on screen.
          ListHeaderComponent={error ? <LoadFailed compact message={t(error)} onRetry={retry} retrying={loading} /> : undefined}
          ListEmptyComponent={<EmptyState kind="friends" title={t('ranking.emptyTitle')} body={t('ranking.emptyBody')} actions={[{ label: t('ranking.playOnline'), onPress: () => onNavigate('online'), primary: true }]} />}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  list: { flexGrow: 1, paddingHorizontal: GUTTER, paddingBottom: 16, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 12 },
  me: { borderColor: colors.blue, backgroundColor: colors.blueDim },
  rank: { width: 24, textAlign: 'center', color: colors.text2, fontWeight: '700', fontSize: 16 },
  name: { color: colors.text, fontWeight: '600', fontSize: 16 },
  meta: { color: colors.text2, fontSize: 13, marginTop: 2 },
  rating: { color: colors.blueHi, fontWeight: '700', fontSize: 18 },
});
