import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, FlatList, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { useMatchHistory } from '../hooks/useMatchHistory';
import type { Screen } from '../types/navigation.types';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { MatchRow } from '../components/history/MatchRow';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';
import { GUTTER } from '../theme/layout';

interface Props { onNavigate: (screen: Screen) => void }

export const HistoryScreen: FC<Props> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const { rows, pending, loading, error, retry } = useMatchHistory();

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('history.title')} subtitle={!pending && !loading && !error ? t('history.count', { count: rows.length }) : undefined} />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={styles.list}
        // Local matches stay on screen whatever the cloud does; only the notice changes.
        ListHeaderComponent={error ? <LoadFailed compact message={t('history.cloudFailed', { reason: t(error) })} onRetry={retry} retrying={loading} /> : undefined}
        ListEmptyComponent={
          pending ? <EmptyState title={t('history.loading')} loading />
            : error ? undefined : <EmptyState kind="replays" title={t('history.emptyTitle')} body={t('history.emptyBody')} actions={[{ label: t('history.play'), onPress: () => onNavigate('local'), primary: true }]} />
        }
        renderItem={({ item }) => <MatchRow item={item} />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  list: { flexGrow: 1, paddingHorizontal: GUTTER, paddingBottom: 16, gap: 8 },
});
