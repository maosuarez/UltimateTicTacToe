import type { FC, ReactNode } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { Player } from '@ultimate-tricki/types';
import { colors } from '@ultimate-tricki/ui';
import { useFade } from '../../hooks/useFade';
import { usePlayerTones } from '../../theme/playerTones';

interface Props {
  side: Player;
  name: string;
  /** Whose turn it is while active; who they are otherwise. */
  subtitle: string;
  active: boolean;
  height: number;
  /** A message is over the card: the name makes way for it. */
  covered?: boolean;
  avatar: ReactNode;
  /** The clock or the sub-boards won. */
  value: ReactNode;
  valueLabel: string;
}

export const PlayerCard: FC<Props> = ({ side, name, subtitle, active, height, covered = false, avatar, value, valueLabel }) => {
  const lit = useFade(active);
  const tone = usePlayerTones()[side];
  const id = `card-${side}`;
  return (
    <View style={[styles.card, { height }]} testID={`player-${side}`} accessible accessibilityLabel={[name, subtitle, valueLabel].join(', ')} accessibilityState={{ selected: active }}>
      <View style={[StyleSheet.absoluteFill, styles.back]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.back, { borderColor: tone.main, opacity: lit }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={tone.cardFrom} />
              <Stop offset="1" stopColor={tone.cardTo} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
      {avatar}
      <View style={[styles.texts, covered && styles.hidden]}>
        <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.3}>{name}</Text>
        <Text style={[styles.subtitle, active && styles.on]} numberOfLines={1} maxFontSizeMultiplier={1.3} accessibilityLiveRegion={active ? 'polite' : 'none'}>{subtitle}</Text>
      </View>
      {value}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  back: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, overflow: 'hidden' },
  texts: { flex: 1, gap: 2 },
  hidden: { opacity: 0 },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  subtitle: { color: colors.text2, fontSize: 14 },
  on: { color: colors.text, fontWeight: '600' },
});
