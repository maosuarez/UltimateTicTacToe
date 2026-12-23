import type { FC } from 'react';
import { Animated, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Player } from '@ultimate-tricki/types';
import { useFade } from '../../hooks/useFade';
import { MAX_CONTENT } from '../../theme/layout';
import { usePlayerTones } from '../../theme/playerTones';

/** A soft light in the player's color, from their side of the screen, while it is their turn. */
export const TurnGlow: FC<{ side: Player; at: 'top' | 'bottom'; on: boolean }> = ({ side, at, on }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const opacity = useFade(on);
  const color = usePlayerTones()[side].main;
  const id = `glow-${at}-${side}`;
  // Screens stay in a centred column clear of the system bars; the light reaches the edges of the window.
  const left = -(Math.max(0, width - MAX_CONTENT) / 2);
  return (
    <Animated.View pointerEvents="none" style={[styles.glow, { left, width, top: -insets.top, height, opacity }]}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id={id} gradientUnits="userSpaceOnUse" cx={width / 2} cy={at === 'top' ? 0 : height} rx={width} ry={height * 0.45}>
            <Stop offset="0" stopColor={color} stopOpacity={0.24} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
};

const styles = StyleSheet.create({ glow: { position: 'absolute' } });
