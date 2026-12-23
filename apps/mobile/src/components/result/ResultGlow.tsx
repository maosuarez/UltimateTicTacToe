import type { FC } from 'react';
import { Animated, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Player } from '@ultimate-tricki/types';
import { useEnter, type Motion } from '../../hooks/useEnter';
import { MAX_CONTENT } from '../../theme/layout';
import { usePlayerTones } from '../../theme/playerTones';

/** Light in the winner's color: around the board on a victory, only from above on a defeat. */
export const ResultGlow: FC<{ side: Player; won: boolean; motion: Motion }> = ({ side, won, motion }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const opacity = useEnter(motion, 300, 700);
  const color = usePlayerTones()[side].main;
  return (
    <Animated.View pointerEvents="none" style={[styles.glow, { left: -Math.max(0, width - MAX_CONTENT) / 2, width, top: -insets.top, height, opacity }]}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="result-glow" gradientUnits="userSpaceOnUse" cx={width / 2} cy={won ? height * 0.3 : 0} rx={width * 1.1} ry={height * (won ? 0.5 : 0.4)}>
            <Stop offset="0" stopColor={color} stopOpacity={won ? 0.34 : 0.16} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#result-glow)" />
      </Svg>
    </Animated.View>
  );
};

const styles = StyleSheet.create({ glow: { position: 'absolute' } });
