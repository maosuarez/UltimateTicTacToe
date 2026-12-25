import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import type { Screen } from '../types/navigation.types';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAchievementText } from '../hooks/useAchievementText';
import { AchievementStatus } from '../components/profile/AchievementStatus';
import { Medal } from '../components/profile/Medal';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';
import { GUTTER } from '../theme/layout';
import { METALS, medalMetal } from '@ultimate-tricki/ui/medals';
import { achievementProgress, orderAchievements } from '../utils/achievementProgress';

interface Props {
  onBack: () => void;
  onNavigate: (screen: Screen) => void;
}

export const AchievementsScreen: FC<Props> = ({ onBack, onNavigate }) => {
  const { t } = useTranslation();
  const session = useUserStore((s) => (s.session?.isAnonymous ? null : s.session));
  const { data, loading, error, retry } = useAsyncData(() => supabaseService.achievements.getAll(session!.userId), !!session, [session?.userId]);
  // Only for the bars of what is still locked: without it they are not drawn.
  const me = useAsyncData(() => supabaseService.stats.getRankingEntry(session!.userId), !!session, [session?.userId]);
  const describe = useAchievementText();
  const unlocked = data?.filter((a) => a.unlocked).length ?? 0;

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('achievements.title')} onBack={onBack} subtitle={data ? t('achievements.unlockedCount', { unlocked, total: data.length }) : undefined} />
      {!session ? (
        <EmptyState title={t('achievements.signInTitle')} body={t('achievements.signInBody')} actions={[{ label: t('account.signIn'), onPress: () => onNavigate('profile'), primary: true }]} />
      ) : data === null ? (
        loading ? <EmptyState title={t('common.loading')} loading /> : <LoadFailed message={error ? t(error) : ''} onRetry={retry} retrying={loading} />
      ) : (
        <ScrollView contentContainerStyle={styles.grid}>
          {error ? <View style={{ width: '100%' }}><LoadFailed compact message={t(error)} onRetry={retry} retrying={loading} /></View> : null}
          {orderAchievements(data, () => 0).map((a) => {
            const { secret, name, description } = describe(a);
            return (
              <View key={a.id} style={[styles.card, a.unlocked && { borderColor: METALS[medalMetal(a.id, true)].face }]}>
                <Medal id={a.id} unlocked={a.unlocked} secret={secret} size={64} />
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.desc}>{description}</Text>
                <AchievementStatus item={a} progress={achievementProgress(a.id, me.data?.stats ?? null, me.data?.profile.rating ?? null)} />
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: GUTTER, paddingBottom: 16 },
  card: { width: '47%', flexGrow: 1, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 14, gap: 5 },
  name: { color: colors.text, fontWeight: '600', fontSize: 15, textAlign: 'center', marginTop: 4 },
  desc: { color: colors.text2, fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
