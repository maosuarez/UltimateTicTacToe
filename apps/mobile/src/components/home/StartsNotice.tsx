import { useEffect, useRef, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { Mark } from '../game/Mark';
import { useAppForeground } from '../ui/emptyMotion';
import { Icon } from '../ui/Icon';
import { Reveal } from '../ui/Reveal';

/** How far the phone travels, from one player's mark to the other's. */
const TRAVEL = 34;
const HOLD_MS = 1100;
const PASS_MS = 550;

/** Who starts, with a phone that goes from one player to the other. Still with reduced motion. */
export const StartsNotice: FC<{ name: string }> = ({ name }) => {
  const { t } = useTranslation();
  const reduced = useReduceMotion();
  const foreground = useAppForeground();
  const moving = reduced === false && foreground;
  // 0: X has the phone; 1: O has it.
  const holder = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    holder.setValue(0);
    if (!moving) return;
    const pass = (toValue: number) => Animated.timing(holder, { toValue, duration: PASS_MS, delay: HOLD_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
    const passing = Animated.loop(Animated.sequence([pass(1), pass(0)]));
    passing.start();
    return () => passing.stop();
  }, [moving, holder]);
  // The player with the phone stands out.
  const lit = (from: number, to: number) => ({
    opacity: holder.interpolate({ inputRange: [0, 1], outputRange: from > to ? [1, 0.45] : [0.45, 1] }),
    transform: [{ scale: holder.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }],
  });
  return (
    <Reveal kind="pop" style={styles.notice}>
      <View style={styles.scene} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        <Animated.View style={lit(1.15, 0.85)}><Mark player="X" size={24} /></Animated.View>
        <View style={styles.track}>
          <Animated.View style={{ transform: [{ translateX: holder.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] }) }, { rotate: holder.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '14deg', '0deg'] }) }] }}>
            <Icon name="phone" size={22} />
          </Animated.View>
        </View>
        <Animated.View style={lit(0.85, 1.15)}><Mark player="O" size={24} /></Animated.View>
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>{t('home.local.starts', { name })}</Text>
        <Text style={styles.body}>{t('home.local.pass')}</Text>
      </View>
    </Reveal>
  );
};

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, marginVertical: 'auto', paddingVertical: 8, paddingHorizontal: 14, backgroundColor: colors.blueDim, borderRadius: radii.lg },
  scene: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  track: { width: TRAVEL + 22 },
  text: { flex: 1 },
  title: { color: colors.text, fontSize: 16, fontWeight: '700' },
  body: { color: colors.text2, fontSize: 13, lineHeight: 17 },
});
