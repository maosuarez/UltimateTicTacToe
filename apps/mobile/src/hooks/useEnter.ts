import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

/** Whether things move: null until the system's setting is known, false when they are simply there. */
export type Motion = boolean | null;

const SOFT = Easing.out(Easing.cubic);

/** Goes once from 0 to 1, `delay` ms after the screen opens. */
export function useEnter(motion: Motion, delay: number, duration: number, easing: (t: number) => number = SOFT): Animated.Value {
  const value = useRef(new Animated.Value(motion === false ? 1 : 0)).current;
  useEffect(() => {
    if (motion === null) return;
    if (!motion) { value.setValue(1); return; }
    const entrance = Animated.timing(value, { toValue: 1, delay, duration, easing, useNativeDriver: true });
    entrance.start();
    return () => entrance.stop();
    // The timing is fixed: only the setting can change while the screen is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motion, value]);
  return value;
}

/** From one value to another as `value` goes from 0 to 1. */
export const between = (value: Animated.Value, from: number, to: number): Animated.AnimatedInterpolation<number> =>
  value.interpolate({ inputRange: [0, 1], outputRange: [from, to] });

/** Visible from early on, so a bounce never makes it transparent again. */
export const appear = (value: Animated.Value): Animated.AnimatedInterpolation<number> =>
  value.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' });
