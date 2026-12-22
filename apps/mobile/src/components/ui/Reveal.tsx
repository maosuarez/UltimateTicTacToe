import { useEffect, useRef, type FC, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';

const STAGGER_MS = 70;

type Kind = 'rise' | 'pop' | 'grow';

const ENTRANCE: Record<Kind, { duration: number; easing: (t: number) => number; scaleFrom?: number }> = {
  rise: { duration: 340, easing: Easing.out(Easing.cubic) },
  pop: { duration: 480, easing: Easing.out(Easing.back(1.8)), scaleFrom: 0.6 },
  grow: { duration: 160, easing: Easing.out(Easing.cubic), scaleFrom: 0.85 },
};

interface Props {
  children: ReactNode;
  /** Place in the screen's entrance: each one starts a little after the one before. */
  order?: number;
  /** `rise` slides up; `pop` grows with a small bounce; `grow` opens a menu, quickly. */
  kind?: Kind;
  style?: StyleProp<ViewStyle>;
}

/** Brings its content in once, on mount. With reduced motion it is simply there. */
export const Reveal: FC<Props> = ({ children, order = 0, kind = 'rise', style }) => {
  const reduced = useReduceMotion();
  const { duration, easing, scaleFrom } = ENTRANCE[kind];
  const shown = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced === null) return;
    if (reduced) { shown.setValue(1); return; }
    const entrance = Animated.timing(shown, {
      toValue: 1,
      duration,
      delay: order * STAGGER_MS,
      easing,
      useNativeDriver: true,
    });
    entrance.start();
    return () => entrance.stop();
    // `order` only sets the first delay: a row that moves in the list does not enter again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, shown]);
  const move = scaleFrom !== undefined
    ? { scale: shown.interpolate({ inputRange: [0, 1], outputRange: [scaleFrom, 1] }) }
    : { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) };
  return (
    <Animated.View style={[style, { opacity: shown.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [move] }]}>
      {children}
    </Animated.View>
  );
};
