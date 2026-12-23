import { useEffect, useRef, type FC } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { MAX_FORM } from '../../theme/layout';

const WIDTH = 70;

/** A light that crosses its button from time to time. The button must hide what overflows. */
export const Shine: FC = () => {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const sweep = Animated.loop(Animated.sequence([
      Animated.timing(value, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(1200),
    ]));
    const timer = setTimeout(() => sweep.start(), 2700);
    return () => { clearTimeout(timer); sweep.stop(); };
  }, [value]);
  return (
    <Animated.View pointerEvents="none" style={[styles.light, { transform: [{ translateX: value.interpolate({ inputRange: [0, 1], outputRange: [-WIDTH * 1.5, MAX_FORM + WIDTH] }) }, { skewX: '-18deg' }] }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#fff" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#fff" stopOpacity={0.3} />
            <Stop offset="1" stopColor="#fff" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shine)" />
      </Svg>
    </Animated.View>
  );
};

const styles = StyleSheet.create({ light: { position: 'absolute', left: 0, top: 0, bottom: 0, width: WIDTH } });
