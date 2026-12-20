import { useEffect, useMemo, useState, type FC } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import { storageService, type LocalMatchRecord } from '../services/storage.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { buildHistoryRows } from '../utils/historyRows';
import type { ResultTone } from '../utils/matchResultText';
import type { Screen } from '../types/navigation.types';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';

const TONE_COLOR: Record<ResultTone, string> = { win: colors.green, loss: colors.redHi, draw: colors.text2, neutral: colors.text2 };
const MODE_LABEL: Record<string, string> = { local: 'local', online: 'online', ai: 'vs AI' };

interface Props { onNavigate: (screen: Screen) => void }

export const HistoryScreen: FC<Props> = ({ onNavigate }) => {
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
      <ScreenHeader title="History" subtitle={local !== null && !remote.loading && !remote.error ? `${rows.length} matches` : undefined} />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}
        // Local matches stay on screen whatever the cloud does; only the notice changes.
        ListHeaderComponent={remote.error ? <LoadFailed compact message={`Cloud matches could not be loaded. ${remote.error}`} onRetry={remote.retry} retrying={remote.loading} /> : undefined}
        ListEmptyComponent={
          local === null || (remote.loading && remote.data === null) ? <EmptyState title="Loading matches…" loading />
            : remote.error ? undefined : <EmptyState kind="replays" title="Your best games will live here" body="Finished games show up here, ready to review." actions={[{ label: 'Play a game', onPress: () => onNavigate('local'), primary: true }]} />
        }
        renderItem={({ item }) => (
          <View style={styles.row} accessible accessibilityLabel={`${item.x} versus ${item.o}, ${item.label}, ${item.moves} moves`}>
            <View style={{ flex: 1 }}>
              <Text style={styles.players} numberOfLines={1}>
                <Text style={{ color: colors.blueHi }}>{item.x}</Text> vs <Text style={{ color: colors.redHi }}>{item.o}</Text>
              </Text>
              <Text style={styles.meta}>{MODE_LABEL[item.mode] ?? item.mode} · {item.moves} moves · {new Date(item.at).toLocaleDateString()}</Text>
            </View>
            <Text style={[styles.result, { color: TONE_COLOR[item.tone] }]}>{item.label}</Text>
          </View>
        )}
      />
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
