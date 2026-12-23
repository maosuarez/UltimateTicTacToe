import { useEffect, useRef, type FC, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@ultimate-tricki/ui';
import { appear, between, useEnter, type Motion } from '../../hooks/useEnter';
import { MAX_FORM } from '../../theme/layout';
import { touchBox } from '../../theme/touch';
import { Icon, type IconName } from '../ui/Icon';
import { Shine } from './Shine';

export interface ResultAction {
  icon: IconName;
  label: string;
  /** Second line: against whom, or what is happening. */
  detail?: string;
  onPress: () => void;
  /** Waiting for something: it cannot be pressed again. */
  busy?: boolean;
}

interface Props {
  primary: ResultAction;
  secondary: ResultAction | null;
  onHome: () => void;
  onViewBoard: () => void;
  heights: { primary: number; secondary: number };
  motion: Motion;
}

const Rise: FC<{ motion: Motion; delay: number; children: ReactNode }> = ({ motion, delay, children }) => {
  const value = useEnter(motion, delay, 480, Easing.out(Easing.back(1.2)));
  return <Animated.View style={{ opacity: appear(value), transform: [{ translateY: between(value, 70, 0) }] }}>{children}</Animated.View>;
};

/** A slow breath that points at the main button. */
function usePulse(on: boolean): Animated.Value {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) { value.setValue(0); return; }
    const beat = (toValue: number) => Animated.timing(value, { toValue, duration: 850, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const pulse = Animated.loop(Animated.sequence([beat(1), beat(0)]));
    const timer = setTimeout(() => pulse.start(), 2700);
    return () => { clearTimeout(timer); pulse.stop(); };
  }, [on, value]);
  return value;
}

/** What to do next, by the thumb: another match first, the way out last. */
export const ResultFooter: FC<Props> = ({ primary, secondary, onHome, onViewBoard, heights, motion }) => {
  const { t } = useTranslation();
  const { busy = false } = primary;
  const calls = motion === true && !busy;
  const pulse = usePulse(calls);
  const quiet = (icon: IconName, label: string, onPress: () => void) => (
    <Pressable style={({ pressed }) => [styles.quiet, pressed && styles.dim]} onPress={onPress} accessibilityRole="button">
      <Icon name={icon} size={18} color={colors.text2} />
      <Text style={styles.quietText}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={styles.footer}>
      {/* With one button less, the rest of the screen stays where it was. */}
      {secondary === null && <View style={{ height: heights.secondary }} />}
      <Rise motion={motion} delay={1900}>
        <Animated.View style={{ transform: [{ scale: between(pulse, 1, 1.03) }] }}>
          <Pressable
            testID="result-primary"
            style={({ pressed }) => [styles.primary, { minHeight: heights.primary }, busy && styles.busy, pressed && styles.dim]}
            onPress={primary.onPress}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
          >
            {calls && <Shine />}
            {busy ? <ActivityIndicator color="#fff" /> : <Icon name={primary.icon} size={24} color="#fff" />}
            <View style={styles.words}>
              <Text style={styles.label} maxFontSizeMultiplier={1.3}>{primary.label}</Text>
              {primary.detail ? <Text style={styles.detail} numberOfLines={2} maxFontSizeMultiplier={1.3}>{primary.detail}</Text> : null}
            </View>
          </Pressable>
        </Animated.View>
      </Rise>
      {secondary !== null && (
        <Rise motion={motion} delay={2020}>
          <Pressable style={({ pressed }) => [styles.secondary, { minHeight: heights.secondary }, pressed && styles.lit]} onPress={secondary.onPress} accessibilityRole="button">
            <Icon name={secondary.icon} size={20} color={colors.text} />
            <Text style={styles.secondaryText} maxFontSizeMultiplier={1.3}>{secondary.label}</Text>
          </Pressable>
        </Rise>
      )}
      <Rise motion={motion} delay={2140}>
        <View style={styles.row}>
          {quiet('home', t('common.home'), onHome)}
          {quiet('grid', t('result.viewBoard'), onViewBoard)}
        </View>
      </Rise>
    </View>
  );
};

const styles = StyleSheet.create({
  footer: { width: '100%', maxWidth: MAX_FORM, alignSelf: 'center', gap: 8 },
  primary: { ...touchBox, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, overflow: 'hidden', backgroundColor: colors.blueFill },
  busy: { backgroundColor: colors.cardHi },
  dim: { opacity: 0.85 },
  lit: { backgroundColor: colors.cardHi },
  words: { flexShrink: 1 },
  label: { color: '#fff', fontSize: 20, fontWeight: '700' },
  detail: { color: '#E4ECFB', fontSize: 13, fontWeight: '500' },
  secondary: { ...touchBox, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, borderRadius: 18, borderWidth: 1, borderColor: colors.borderHi, backgroundColor: colors.card },
  secondaryText: { color: colors.text, fontSize: 16, fontWeight: '600', flexShrink: 1 },
  row: { flexDirection: 'row' },
  quiet: { ...touchBox, flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  quietText: { color: colors.text2, fontSize: 14, fontWeight: '600' },
});
