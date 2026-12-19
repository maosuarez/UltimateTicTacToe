import { useEffect, useState, type FC } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../../services/supabase.service';
import type { RemoteMatch } from '../../types/match.types';

export const CloudMatchList: FC<{ userId: string }> = ({ userId }) => {
  const [matches, setMatches] = useState<RemoteMatch[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void supabaseService.matches
      .getUserMatches(userId, { limit: 20 })
      .then(setMatches)
      .catch((err) => setError(String((err as { message?: string })?.message ?? err)));
  }, [userId]);

  return (
    <View style={styles.list}>
      <Text style={styles.h2}>Match history</Text>
      {error && <Text style={[styles.caption, { color: colors.redHi }]}>{error}</Text>}
      {matches.length === 0 && !error && <Text style={styles.caption}>No saved matches yet.</Text>}
      {matches.map((m) => (
        <View key={m.id} style={styles.row}>
          <Text style={styles.body}>
            {m.playerXName} vs {m.playerOName} — {m.result.toUpperCase()} ({m.mode}, {m.totalMoves} moves)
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
