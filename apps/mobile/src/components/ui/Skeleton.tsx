import { useEffect, useRef, type FC } from 'react';
import { Animated, Easing, type DimensionValue } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useReduceMotion } from '../../hooks/useReduceMotion';

interface Props { width: DimensionValue; height: number; radius?: number }

/** Pulsing block that keeps the place of content still loading. Decorative: the parent says what is loading. */
export const Skeleton: FC<Props> = ({ width, height, radius = radii.sm }) => {
  const reduced = useReduceMotion();
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduced !== false) { pulse.setValue(1); return; }
    const step = (toValue: number): Animated.CompositeAnimation =>
      Animated.timing(pulse, { toValue, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(0.45), step(1)]));
    loop.start();
    return () => loop.stop();
  }, [reduced, pulse]);
  return <Animated.View style={{ width, height, borderRadius: radius, backgroundColor: colors.borderHi, opacity: pulse }} />;
};
