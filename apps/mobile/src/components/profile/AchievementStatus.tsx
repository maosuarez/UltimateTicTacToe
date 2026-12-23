import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { useFormat } from '../../hooks/useFormat';
import type { AchievementWithStatus } from '../../types/achievement.types';
import type { Progress } from '../../utils/achievementProgress';

/** When it was earned, or how much is done when that can be counted. */
export const AchievementStatus: FC<{ item: AchievementWithStatus; progress: Progress | null }> = ({ item, progress }) => {
  const { t } = useTranslation();
  const format = useFormat();
  if (item.unlocked) {
    const date = item.unlockedAt ? format.date(item.unlockedAt) : '';
    return <Text style={styles.earned}>{date ? t('achievements.earnedOn', { date }) : t('achievements.earned')}</Text>;
  }
  if (progress === null || item.isHidden) return null;
  return (
    <View style={styles.box} accessible accessibilityLabel={t('achievements.progress', { done: progress.done, goal: progress.goal })}>
      <View style={styles.track}><View style={[styles.done, { width: `${(progress.done / progress.goal) * 100}%` }]} /></View>
      <Text style={styles.count}>{progress.done} / {progress.goal}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  earned: { color: colors.green, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  box: { width: '100%', alignItems: 'center', gap: 4, marginTop: 2 },
  track: { width: '80%', height: 6, borderRadius: 3, backgroundColor: colors.borderHi, overflow: 'hidden' },
  done: { height: 6, borderRadius: 3, backgroundColor: colors.blue },
  count: { color: colors.text2, fontSize: 12, fontVariant: ['tabular-nums'] },
});
