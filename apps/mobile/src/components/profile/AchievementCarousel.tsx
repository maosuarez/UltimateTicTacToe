// The achievements passing sideways: the one in the middle is large, its neighbours smaller and dimmed.
import { useEffect, useRef, useState, type ComponentRef, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useAchievementText } from '../../hooks/useAchievementText';
import { GUTTER } from '../../theme/layout';
import { METALS, medalMetal } from '@ultimate-tricki/ui/medals';
import { touchBox } from '../../theme/touch';
import type { AchievementWithStatus } from '../../types/achievement.types';
import type { UserStats } from '../../types/user.types';
import { achievementProgress, orderAchievements } from '../../utils/achievementProgress';
import { Icon } from '../ui/Icon';
import { AchievementStatus } from './AchievementStatus';
import { Medal } from './Medal';

const CARD = 216;
const HEIGHT = 262;
/** Distance between the middles of two cards: a neighbour at 0.78 leaves a small gap. */
const STEP = 200;

interface Props {
  items: AchievementWithStatus[];
  stats: UserStats | null;
  rating: number | null;
  onOpenAll: () => void;
}

export const AchievementCarousel: FC<Props> = ({ items, stats, rating, onOpenAll }) => {
  const { t } = useTranslation();
  const describe = useAchievementText();
  const progressOf = (id: string) => achievementProgress(id, stats, rating);
  const list = orderAchievements(items, (id) => { const p = progressOf(id); return p ? p.done / p.goal : 0; });
  const earned = list.filter((a) => a.unlocked).length;
  const first = Math.max(0, earned - 1);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(first);
  const x = useRef(new Animated.Value(first * STEP)).current;
  const scroll = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const start = useRef(first * STEP).current;

  // `contentOffset` places it on the phone; the browser ignores that and needs the call.
  useEffect(() => { if (width > 0) scroll.current?.scrollTo({ x: start, animated: false }); }, [width, start]);

  return (
    <View style={styles.section}>
      <Pressable style={({ pressed }) => [styles.head, pressed && styles.pressed]} onPress={onOpenAll} accessibilityRole="button" accessibilityLabel={t('achievements.seeAll', { unlocked: earned, total: list.length })}>
        <Text style={styles.title}>{t('achievements.title')}</Text>
        <Text style={styles.count}>{t('achievements.countOf', { unlocked: earned, total: list.length })}</Text>
        <Icon name="chev-r" color={colors.text2} />
      </Pressable>
      <View style={styles.window} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? <Animated.ScrollView
          contentOffset={{ x: start, y: 0 }}
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={STEP}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: (width - STEP) / 2 }}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], {
            useNativeDriver: true,
            listener: (e: { nativeEvent: { contentOffset: { x: number } } }) => setAt(Math.max(0, Math.min(list.length - 1, Math.round(e.nativeEvent.contentOffset.x / STEP)))),
          })}
        >
          {list.map((a, i) => {
            const { secret, name, description } = describe(a);
            const range = { inputRange: [(i - 1) * STEP, i * STEP, (i + 1) * STEP], extrapolate: 'clamp' as const };
            return (
              <View key={a.id} style={styles.slot}>
                <Animated.View style={[styles.card, a.unlocked && { borderColor: METALS[medalMetal(a.id, true)].face }, { opacity: x.interpolate({ ...range, outputRange: [0.6, 1, 0.6] }), transform: [{ scale: x.interpolate({ ...range, outputRange: [0.78, 1, 0.78] }) }] }]}>
                  <Medal id={a.id} unlocked={a.unlocked} secret={secret} size={104} />
                  <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.2}>{name}</Text>
                  <Text style={styles.desc} numberOfLines={2} maxFontSizeMultiplier={1.2}>{description}</Text>
                  <AchievementStatus item={a} progress={progressOf(a.id)} />
                </Animated.View>
              </View>
            );
          })}
        </Animated.ScrollView> : null}
      </View>
      <View style={styles.dots} accessible={false} importantForAccessibility="no-hide-descendants">
        {list.map((a, i) => <View key={a.id} style={[styles.dot, i === at && styles.on]} />)}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: { gap: 6 },
  head: { ...touchBox, flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', gap: 8 },
  pressed: { opacity: 0.7 },
  title: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '700' },
  count: { color: colors.text2, fontSize: 14 },
  // Cards come in from the edges of the screen.
  window: { height: HEIGHT, marginHorizontal: -GUTTER },
  slot: { width: STEP, height: HEIGHT, alignItems: 'center' },
  card: { width: CARD, height: HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 5, padding: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl },
  name: { color: colors.text, fontSize: 19, fontWeight: '700', marginTop: 6 },
  desc: { color: colors.text2, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.borderHi },
  on: { width: 18, backgroundColor: colors.blueHi },
});
