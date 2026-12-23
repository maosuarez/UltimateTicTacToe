import { useEffect, useRef, useState, type FC } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { Mark } from '../game/Mark';

const DELAY_MS = 950;
const FALL_MS = 2800;
const PIECES = 34;

interface Bit { kind: number; size: number; x: number; up: number; turn: number; late: number }

/** The same burst every time: spread around, a little uneven. */
const BITS: readonly Bit[] = Array.from({ length: PIECES }, (_, i) => {
  const noise = (n: number): number => { const v = Math.sin((i + 1) * n) * 10_000; return v - Math.floor(v); };
  const angle = (i / PIECES) * Math.PI * 2;
  const reach = 80 + noise(12.9) * 170;
  return { kind: i % 4, size: 13 + noise(78.2) * 13, x: Math.cos(angle) * reach * 0.85, up: 90 + Math.abs(Math.sin(angle)) * reach, turn: (noise(37.7) - 0.5) * 900, late: noise(4.1) * 0.08 };
});

/** Marks and paper of the game thrown up once and falling to the bottom. Gone afterwards. */
export const Confetti: FC<{ top: number; fall: number }> = ({ top, fall }) => {
  const value = useRef(new Animated.Value(0)).current;
  const [done, setDone] = useState(false);
  useEffect(() => {
    const burst = Animated.timing(value, { toValue: 1, delay: DELAY_MS, duration: FALL_MS, easing: Easing.linear, useNativeDriver: true });
    burst.start(({ finished }) => { if (finished) setDone(true); });
    return () => burst.stop();
  }, [value]);
  if (done) return null;
  return (
    <View testID="confetti" style={[styles.origin, { top }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BITS.map((b, i) => {
        // Up fast and slowing down, then down faster and faster.
        const at = [0, 0.08, 0.16, 0.26, 0.36, 0.5, 0.65, 0.8, 1].map((p) => Math.min(1, p + (p > 0 && p < 1 ? b.late : 0)));
        const y = [0, -b.up * 0.6, -b.up * 0.88, -b.up, -b.up * 0.92, -b.up * 0.5 + fall * 0.06, fall * 0.3, fall * 0.62, fall * 1.15];
        const x = [0, b.x * 0.55, b.x * 0.82, b.x * 0.95, b.x, b.x * 1.06, b.x * 1.12, b.x * 1.18, b.x * 1.25];
        return (
          <Animated.View
            key={i}
            style={[styles.bit, {
              opacity: value.interpolate({ inputRange: [0, 0.03, 0.85, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: value.interpolate({ inputRange: at, outputRange: x }) },
                { translateY: value.interpolate({ inputRange: at, outputRange: y }) },
                { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${b.turn}deg`] }) },
              ],
            }]}
          >
            {b.kind < 2
              ? <Mark player={b.kind === 0 ? 'X' : 'O'} size={b.size} />
              : <View style={{ width: b.size * 0.5, height: b.size * 0.8, borderRadius: 2, backgroundColor: b.kind === 2 ? colors.amber : colors.text }} />}
          </Animated.View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  origin: { position: 'absolute', left: '50%', width: 0, height: 0, zIndex: 3 },
  bit: { position: 'absolute' },
});
