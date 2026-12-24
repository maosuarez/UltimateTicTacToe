import { useEffect, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useAchievementNewsStore } from '../../stores/achievementNews.store';
import { GUTTER } from '../../theme/layout';
import { Medal } from './Medal';

const SHOWN_MS = 8_000;

/** What the match just played earned; goes away by itself or with a tap. */
export const AchievementToast: FC = () => {
  const { t } = useTranslation();
  const { earned, dismiss } = useAchievementNewsStore();

  useEffect(() => {
    if (earned.length === 0) return;
    const timer = setTimeout(dismiss, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [earned, dismiss]);

  if (earned.length === 0) return null;
  const names = earned.map((id) => t(`achievements.items.${id}.name`, { defaultValue: id })).join(', ');
  return (
    <View style={styles.place} pointerEvents="box-none">
      <Pressable style={styles.card} onPress={dismiss} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Medal id={earned[0]} unlocked size={36} />
        <View style={styles.text}>
          <Text style={styles.label}>{t('achievements.news', { count: earned.length })}</Text>
          <Text style={styles.names}>{names}</Text>
        </View>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  place: { position: 'absolute', top: 8, left: 0, right: 0, paddingHorizontal: GUTTER, zIndex: 9, elevation: 9 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, boxShadow: '0 12px 32px rgba(0,0,0,0.6)' },
  text: { flex: 1, gap: 2 },
  label: { color: colors.text2, fontSize: 13 },
  names: { color: colors.text, fontSize: 16, fontWeight: '700' },
});
