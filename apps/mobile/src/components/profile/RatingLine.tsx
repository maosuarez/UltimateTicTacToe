import { useState, type FC } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { colors } from '@ultimate-tricki/ui';

const HEIGHT = 96;
/** Room for the thickness of the line and the dot at its end. */
const EDGE = 7;

/** The rating match by match. Decorative: the parent says it in words. */
export const RatingLine: FC<{ points: number[] }> = ({ points }) => {
  const [width, setWidth] = useState(0);
  const low = Math.min(...points);
  const span = Math.max(...points) - low || 1;
  const at = points.map((p, i) => [
    EDGE + (i * (width - 2 * EDGE)) / Math.max(1, points.length - 1),
    HEIGHT - EDGE - ((p - low) / span) * (HEIGHT - 2 * EDGE),
  ]);
  const line = at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const [endX, endY] = at[at.length - 1];
  return (
    <View style={styles.box} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          <Defs>
            <LinearGradient id="rating-area" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.blue} stopOpacity={0.35} />
              <Stop offset="1" stopColor={colors.blue} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={`${line}L${endX.toFixed(1)} ${HEIGHT}L${EDGE} ${HEIGHT}z`} fill="url(#rating-area)" />
          <Path d={line} fill="none" stroke={colors.blueHi} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={endX} cy={endY} r={5} fill="#fff" stroke={colors.blue} strokeWidth={3} />
        </Svg>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({ box: { height: HEIGHT } });
