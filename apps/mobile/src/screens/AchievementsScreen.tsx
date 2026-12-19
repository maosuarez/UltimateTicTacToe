import type { FC } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { Icon } from '../components/ui/Icon';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';

interface Props { onBack: () => void }

export const AchievementsScreen: FC<Props> = ({ onBack }) => {
  const session = useUserStore((s) => s.session);
  const { data, loading, error, retry } = useAsyncData(() => supabaseService.achievements.getAll(session!.userId), !!session, [session?.userId]);
  const unlocked = data?.filter((a) => a.unlocked).length ?? 0;

  return (
    <View style={styles.page}>
      <ScreenHeader title="Achievements" onBack={onBack} subtitle={data ? `${unlocked} / ${data.length} unlocked` : undefined} />
      {!session ? (
        <EmptyState title="Sign in to track achievements" body="Guests can't unlock achievements." />
      ) : data === null ? (
        loading ? <EmptyState title="Loading…" loading /> : <LoadFailed message={error ?? ''} onRetry={retry} retrying={loading} />
      ) : (
        <ScrollView contentContainerStyle={styles.grid}>
          {error ? <View style={{ width: '100%' }}><LoadFailed compact message={error} onRetry={retry} retrying={loading} /></View> : null}
          {data.map((a) => (
            <View key={a.id} style={[styles.card, !a.unlocked && { opacity: 0.45 }]}>
              {a.isHidden && !a.unlocked ? <View style={styles.emojiBox}><Icon name="lock" size={28} color={colors.text3} /></View> : <Text style={styles.emoji}>{a.emoji}</Text>}
              <Text style={styles.name} numberOfLines={1}>{a.isHidden && !a.unlocked ? 'Hidden' : a.name}</Text>
              <Text style={styles.desc} numberOfLines={3}>{a.isHidden && !a.unlocked ? 'Keep playing to reveal.' : a.description}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, paddingBottom: 16 },
  card: { width: '48%', flexGrow: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 14, gap: 4 },
  emoji: { fontSize: 28 },
  emojiBox: { height: 34, justifyContent: 'center' },
  name: { color: colors.text, fontWeight: '600', fontSize: 14 },
  desc: { color: colors.text3, fontSize: 12 },
});
