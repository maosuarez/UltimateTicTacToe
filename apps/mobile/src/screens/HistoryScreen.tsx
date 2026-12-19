import { useEffect, useState, type FC } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import { storageService, type LocalMatchRecord } from '../services/storage.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';

interface Row { id: string; x: string; o: string; result: 'x' | 'o' | 'draw'; moves: number; at: string; tag: string }

const RESULT_LABEL = { x: 'X wins', o: 'O wins', draw: 'Draw' } as const;
const RESULT_COLOR = { x: colors.blueHi, o: colors.redHi, draw: colors.text2 } as const;

function fromRemoteResult(r: string): Row['result'] {
  return r === 'x_wins' ? 'x' : r === 'o_wins' ? 'o' : 'draw';
}

export const HistoryScreen: FC = () => {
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

  const rows: Row[] = [
    ...(remote.data ?? []).map((m): Row => ({ id: m.id, x: m.playerXName, o: m.playerOName, result: fromRemoteResult(m.result), moves: m.totalMoves, at: m.endedAt, tag: m.mode })),
    ...(local ?? []).map((m): Row => ({ id: `l-${m.id}`, x: m.playerXName, o: m.playerOName, result: m.result, moves: m.totalMoves, at: m.playedAt, tag: 'local' })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <View style={styles.page}>
      <ScreenHeader title="History" subtitle={local !== null && !remote.loading && !remote.error ? `${rows.length} matches` : undefined} />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}
        // Local matches stay on screen whatever the cloud does; only the notice changes.
        ListHeaderComponent={remote.error ? <LoadFailed compact message={`Cloud matches could not be loaded. ${remote.error}`} onRetry={remote.retry} retrying={remote.loading} /> : undefined}
        ListEmptyComponent={
          local === null || (remote.loading && remote.data === null) ? <EmptyState title="Loading matches…" loading />
            : remote.error ? undefined : <EmptyState title="No matches yet" body="Finished games show up here." />
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.players} numberOfLines={1}>
                <Text style={{ color: colors.blueHi }}>{item.x}</Text> vs <Text style={{ color: colors.redHi }}>{item.o}</Text>
              </Text>
              <Text style={styles.meta}>{item.tag} · {item.moves} moves · {new Date(item.at).toLocaleDateString()}</Text>
            </View>
            <Text style={[styles.result, { color: RESULT_COLOR[item.result] }]}>{RESULT_LABEL[item.result]}</Text>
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
