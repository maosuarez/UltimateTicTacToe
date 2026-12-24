import { useEffect, useRef, type FC } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon } from './Icon';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Spoken names of the two buttons. */
  lessLabel: string;
  moreLabel: string;
}

const REPEAT_MS = 90;

/** A number between two buttons; holding one keeps it going. */
export const Stepper: FC<Props> = ({ label, value, min, max, onChange, lessLabel, moreLabel }) => {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // What a held button reads on each turn, not what it saw when the hold began.
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const stop = (): void => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const move = (by: 1 | -1): void => {
    const next = Math.min(max, Math.max(min, latest.current.value + by));
    if (next === latest.current.value) { stop(); return; }
    // Two turns may come before a render.
    latest.current.value = next;
    latest.current.onChange(next);
  };
  const button = (by: 1 | -1, name: string, off: boolean) => (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.pressed, off && styles.off]}
      onPress={() => move(by)}
      onLongPress={() => { stop(); timer.current = setInterval(() => move(by), REPEAT_MS); }}
      onPressOut={stop}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled: off }}
    >
      <Icon name={by === 1 ? 'plus' : 'minus'} size={18} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={1.3}>{label}</Text>
      <View style={styles.row}>
        {button(-1, lessLabel, value <= min)}
        <Text style={styles.value} maxFontSizeMultiplier={1.3} accessibilityLabel={`${label}: ${value}`} accessibilityLiveRegion="polite">{value}</Text>
        {button(1, moreLabel, value >= max)}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  stepper: { flex: 1, gap: 6 },
  label: { color: colors.text2, fontSize: 13, fontWeight: '500', textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.borderHi, borderRadius: radii.md },
  button: { ...touchBox, alignItems: 'center', borderRadius: radii.md },
  pressed: { backgroundColor: colors.cardHi },
  off: { opacity: 0.35 },
  value: { flex: 1, color: colors.text, fontSize: 22, fontWeight: '700', textAlign: 'center', fontVariant: ['tabular-nums'] },
});
