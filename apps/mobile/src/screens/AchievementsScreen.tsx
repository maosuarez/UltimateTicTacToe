import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const session = useUserStore((s) => s.session);
  const { data, loading, error, retry } = useAsyncData(() => supabaseService.achievements.getAll(session!.userId), !!session, [session?.userId]);
  const unlocked = data?.filter((a) => a.unlocked).length ?? 0;

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('achievements.title')} onBack={onBack} subtitle={data ? t('achievements.unlockedCount', { unlocked, total: data.length }) : undefined} />
      {!session ? (
        <EmptyState title={t('achievements.signInTitle')} body={t('achievements.signInBody')} />
      ) : data === null ? (
        loading ? <EmptyState title={t('common.loading')} loading /> : <LoadFailed message={error ? t(error) : ''} onRetry={retry} retrying={loading} />
      ) : (
        <ScrollView contentContainerStyle={styles.grid}>
          {error ? <View style={{ width: '100%' }}><LoadFailed compact message={t(error)} onRetry={retry} retrying={loading} /></View> : null}
          {data.map((a) => (
            <View key={a.id} style={[styles.card, !a.unlocked && { opacity: 0.45 }]}>
              {a.isHidden && !a.unlocked ? <View style={styles.emojiBox}><Icon name="lock" size={28} color={colors.text3} /></View> : <Text style={styles.emoji}>{a.emoji}</Text>}
              <Text style={styles.name} numberOfLines={1}>{a.isHidden && !a.unlocked ? t('achievements.hidden') : t(`achievements.items.${a.id}.name`, { defaultValue: a.name })}</Text>
              <Text style={styles.desc} numberOfLines={3}>{a.isHidden && !a.unlocked ? t('achievements.hiddenBody') : t(`achievements.items.${a.id}.description`, { defaultValue: a.description })}</Text>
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
