import type { FC } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { canonicalBotName } from '@ultimate-tricki/game-core';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../../services/supabase.service';
import { useAsyncData } from '../../hooks/useAsyncData';
import { LoadFailed } from '../ui/LoadFailed';
import { matchResultText, sideOf } from '../../utils/matchResultText';

export const CloudMatchList: FC<{ userId: string }> = ({ userId }) => {
  const { data, loading, error, retry } = useAsyncData(() => supabaseService.matches.getUserMatches(userId, { limit: 20 }), true, [userId]);

  return (
    <View style={styles.list}>
      <Text style={styles.h2}>Match history</Text>
      {error ? <LoadFailed compact message={error} onRetry={retry} retrying={loading} /> : null}
      {data === null && loading ? <ActivityIndicator color={colors.blue} accessibilityLabel="Loading matches" /> : null}
      {data?.length === 0 && !error ? <Text style={styles.caption}>No saved matches yet.</Text> : null}
      {(data ?? []).map((m) => (
        <View key={m.id} style={styles.row}>
          <Text style={styles.body}>
            {canonicalBotName(m.playerXName)} vs {canonicalBotName(m.playerOName)} — {matchResultText({ result: m.result, mode: m.mode, side: sideOf(userId, m.playerXId, m.playerOId), nameX: canonicalBotName(m.playerXName), nameO: canonicalBotName(m.playerOName) }).label} ({m.mode}, {m.totalMoves} moves)
          </Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  list: { width: '100%', maxWidth: 480, gap: 8 },
  h2: { color: colors.text, fontSize: 18, fontWeight: '600' },
  body: { color: colors.text, fontSize: 14, textAlign: 'center' },
  caption: { color: colors.text3, fontSize: 12, textAlign: 'center' },
  row: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, padding: 10 },
});
