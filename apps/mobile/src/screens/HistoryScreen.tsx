import { useEffect, useMemo, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import { storageService, type LocalMatchRecord } from '../services/storage.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { useFormat } from '../hooks/useFormat';
import { buildHistoryRows, type HistoryRow } from '../utils/historyRows';
import { resultLabelText, type ResultTone } from '../utils/matchResultText';
import { displayLocalName, displayPlayerName } from '../utils/playerName';
import type { Screen } from '../types/navigation.types';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';

const TONE_COLOR: Record<ResultTone, string> = { win: colors.green, loss: colors.redHi, draw: colors.text2, neutral: colors.text2 };

interface Props { onNavigate: (screen: Screen) => void }

export const HistoryScreen: FC<Props> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const session = useUserStore((s) => s.session);
  const [local, setLocal] = useState<LocalMatchRecord[] | null>(null);
  const remote = useAsyncData(() => supabaseService.matches.getUserMatches(session!.userId, { limit: 50 }), !!session, [session?.userId]);

  useEffect(() => {
    let active = true;
    storageService.getMatchHistory().then((l) => { if (active) setLocal(l); }).catch((e: unknown) => {
      console.warn('[history] local read failed:', e);
      if (active) setLocal([]);
    });
    return () => { active = false; };
  }, []);

  const rows = useMemo(() => buildHistoryRows(remote.data, local, session?.userId ?? null), [remote.data, local, session?.userId]);

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('history.title')} subtitle={local !== null && !remote.loading && !remote.error ? t('history.count', { count: rows.length }) : undefined} />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}
        // Local matches stay on screen whatever the cloud does; only the notice changes.
        ListHeaderComponent={remote.error ? <LoadFailed compact message={t('history.cloudFailed', { reason: t(remote.error) })} onRetry={remote.retry} retrying={remote.loading} /> : undefined}
        ListEmptyComponent={
          local === null || (remote.loading && remote.data === null) ? <EmptyState title={t('history.loading')} loading />
            : remote.error ? undefined : <EmptyState kind="replays" title={t('history.emptyTitle')} body={t('history.emptyBody')} actions={[{ label: t('history.play'), onPress: () => onNavigate('local'), primary: true }]} />
        }
        renderItem={({ item }) => <HistoryItem item={item} />}
      />
    </View>
  );
};

const HistoryItem: FC<{ item: HistoryRow }> = ({ item }) => {
  const { t } = useTranslation();
  const format = useFormat();
  const show = (name: string): string => (item.mode === 'local' ? displayLocalName(name, t) : displayPlayerName(name, t));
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
  page: { flex: 1, backgroundColor: colors.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 14 },
  players: { color: colors.text, fontSize: 15, fontWeight: '600' },
  meta: { color: colors.text3, fontSize: 12, marginTop: 3 },
  result: { fontWeight: '700', fontSize: 13 },
});
