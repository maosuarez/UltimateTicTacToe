import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import type { Screen } from '../types/navigation.types';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { Icon } from '../components/ui/Icon';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadFailed } from '../components/ui/LoadFailed';
import { GUTTER } from '../theme/layout';

interface Props {
  onBack: () => void;
  onNavigate: (screen: Screen) => void;
}

export const AchievementsScreen: FC<Props> = ({ onBack, onNavigate }) => {
  const { t } = useTranslation();
  const session = useUserStore((s) => s.session);
  const { data, loading, error, retry } = useAsyncData(() => supabaseService.achievements.getAll(session!.userId), !!session, [session?.userId]);
  const unlocked = data?.filter((a) => a.unlocked).length ?? 0;

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('achievements.title')} onBack={onBack} subtitle={data ? t('achievements.unlockedCount', { unlocked, total: data.length }) : undefined} />
      {!session ? (
        <EmptyState title={t('achievements.signInTitle')} body={t('achievements.signInBody')} actions={[{ label: t('account.signIn'), onPress: () => onNavigate('account'), primary: true }]} />
      ) : data === null ? (
        loading ? <EmptyState title={t('common.loading')} loading /> : <LoadFailed message={error ? t(error) : ''} onRetry={retry} retrying={loading} />
      ) : (
        <ScrollView contentContainerStyle={styles.grid}>
          {error ? <View style={{ width: '100%' }}><LoadFailed compact message={t(error)} onRetry={retry} retrying={loading} /></View> : null}
          {data.map((a) => {
            const secret = a.isHidden && !a.unlocked;
            return (
              <View key={a.id} style={[styles.card, a.unlocked && styles.unlocked]}>
                <View style={styles.top}>
                  {secret ? <Icon name="lock" size={26} color={colors.text2} /> : <Text style={[styles.emoji, !a.unlocked && styles.faded]}>{a.emoji}</Text>}
                  {/* The state is an icon, never only a fainter color. */}
                  {a.unlocked || secret ? null : <Icon name="lock" size={16} color={colors.text3} />}
                </View>
                <Text style={styles.name}>{secret ? t('achievements.hidden') : t(`achievements.items.${a.id}.name`, { defaultValue: a.name })}</Text>
                <Text style={styles.desc}>{secret ? t('achievements.hiddenBody') : t(`achievements.items.${a.id}.description`, { defaultValue: a.description })}</Text>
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
  card: { width: '47%', flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 14, gap: 4 },
  unlocked: { backgroundColor: colors.card, borderColor: colors.blue },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  emoji: { fontSize: 26 },
  faded: { opacity: 0.5 },
  name: { color: colors.text, fontWeight: '600', fontSize: 15 },
  desc: { color: colors.text2, fontSize: 13, lineHeight: 18 },
});
