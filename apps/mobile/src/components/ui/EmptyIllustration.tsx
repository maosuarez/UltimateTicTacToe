// Same three pictures as the web and desktop empty states, drawn with react-native-svg.
// The timeline mirrors their CSS keyframes (percent of one cycle); see emptyMotion.ts.
import type { FC } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { colors } from '@ultimate-tricki/ui';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { sample, useCycle, type Stops } from './emptyMotion';

export type EmptyKind = 'replays' | 'friends' | 'rooms';

const X = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx + r} ${cy - r}L${cx - r} ${cy + r}`;
const cells = (cols: number, rows: number, ox: number, oy: number, step: number): { x: number; y: number }[] =>
  Array.from({ length: cols * rows }, (_, i) => ({ x: ox + (i % cols) * step, y: oy + Math.floor(i / cols) * step }));
const stroke = { fill: 'none', strokeWidth: 4.5, strokeLinecap: 'round' } as const;

const SAMPLE: ReadonlyArray<[number, 'X' | 'O']> = [[4, 'X'], [1, 'O'], [0, 'X'], [6, 'O'], [8, 'X']];
const mid = (i: number): [number, number] => [42 + (i % 3) * 38 + 17, 6 + Math.floor(i / 3) * 38 + 17];

/** `p` is the position in the cycle (0..1); `still` draws the picture that reduced motion shows. */
interface ArtProps { p: number; still: boolean }
const at = (p: number, stops: Stops): number => sample(stops, p);

const Replays: FC<ArtProps> = ({ p, still }) => {
  const [a, b] = [mid(0), mid(8)];
  return (
    <Svg viewBox="0 0 194 146" width="100%" height="100%">
      <Rect x={36} y={0} width={122} height={122} rx={14} fill={colors.surface} stroke={colors.borderHi} />
      {cells(3, 3, 42, 6, 38).map((c) => <Rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={34} height={34} rx={6} fill={colors.surface2} stroke={colors.border} />)}
      {SAMPLE.map(([i, m], n) => {
        const [cx, cy] = mid(i);
        const s = 6 + n * 12;
        const opacity = still ? 1 : at(p, [[0, 0], [s, 0], [s + 4, 1], [92, 1], [97, 0], [100, 0]]);
        return m === 'X'
          ? <Path key={n} d={X(cx, cy, 9)} stroke={colors.blue} {...stroke} opacity={opacity} />
          : <Circle key={n} cx={cx} cy={cy} r={10} stroke={colors.red} {...stroke} opacity={opacity} />;
      })}
      <Line x1={a[0] - 8} y1={a[1] - 8} x2={b[0] + 8} y2={b[1] + 8} stroke={colors.blue} strokeWidth={5} strokeLinecap="round" strokeDasharray="140"
        strokeDashoffset={still ? 0 : at(p, [[0, 140], [62, 140], [70, 0], [100, 0]])}
        opacity={still ? 0.45 : at(p, [[0, 0.45], [92, 0.45], [97, 0], [100, 0]])} />
      <Rect x={36} y={136} width={122} height={4} rx={2} fill={colors.borderHi} />
      <Rect x={36} y={136} height={4} rx={2} fill={colors.blue} width={still ? 122 : at(p, [[0, 0], [6, 0], [70, 122], [100, 122]])} />
    </Svg>
  );
};

const Friends: FC<ArtProps> = ({ p, still }) => (
  <Svg viewBox="0 0 198 138" width="100%" height="100%">
    <Rect x={0} y={8} width={198} height={122} rx={14} fill={colors.surface} stroke={colors.borderHi} />
    {cells(5, 3, 6, 14, 38).map((c) => <Rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={34} height={34} rx={6} fill={colors.surface2} stroke={colors.border} />)}
    <G
      translateX={still ? 0 : at(p, [[0, -38], [14, -38], [22, -38], [36, -38], [44, 0], [92, 0], [100, -38]])}
      translateY={still ? 0 : at(p, [[0, -38], [6, -38], [14, 0], [22, 0], [30, 38], [50, 38], [58, 0], [92, 0], [100, -38]])}
    >
      <Path d={X(61, 69, 9)} stroke={colors.blue} {...stroke} />
    </G>
    <G
      translateX={still ? 0 : at(p, [[0, 38], [24, 38], [32, 38], [38, 38], [46, 0], [92, 0], [100, 38]])}
      translateY={still ? 0 : at(p, [[0, 38], [8, 38], [16, 0], [24, 0], [32, -38], [38, -38], [46, -38], [50, -38], [58, 0], [92, 0], [100, 38]])}
    >
      <Circle cx={137} cy={69} r={10} stroke={colors.red} {...stroke} />
    </G>
    <Rect x={82} y={52} width={34} height={34} rx={6} fill={colors.amber} opacity={still ? 0.22 : at(p, [[0, 0], [58, 0], [64, 0.22], [92, 0.22], [98, 0], [100, 0]])} />
    <Path d="M99.0 58.5L101.8 65.6L109.5 66.1L103.6 71.0L105.5 78.4L99.0 74.3L92.5 78.4L94.4 71.0L88.5 66.1L96.2 65.6z" fill={colors.amber}
      opacity={still ? 1 : at(p, [[0, 0], [60, 0], [66, 1], [92, 1], [98, 0], [100, 0]])} />
  </Svg>
);

const Rooms: FC<ArtProps> = ({ p, still }) => (
  <Svg viewBox="0 0 238 138" width="100%" height="100%">
    <Rect x={58} y={8} width={122} height={122} rx={14} fill={colors.surface} stroke={colors.borderHi} />
    {cells(3, 3, 64, 14, 38).map((c) => <Rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={34} height={34} rx={6} fill={colors.surface2} stroke={colors.border} />)}
    <Circle cx={26} cy={69} r={20} fill={colors.surface} stroke={colors.blue} strokeWidth={2} />
    <Path d={X(26, 69, 8)} stroke={colors.blue} {...stroke} />
    <Circle cx={212} cy={69} r={20} fill={colors.surface} stroke={colors.red} strokeWidth={2} strokeDasharray="5 5" />
    <Circle cx={212} cy={69} r={8.5} stroke={colors.red} {...stroke} opacity={still ? 0.55 : at(p, [[0, 0.2], [50, 0.75], [100, 0.2]])} />
    <Circle cx={212} cy={69} fill="none" stroke={colors.red} strokeWidth={2}
      r={still ? 20 : at(p, [[0, 20], [80, 30], [100, 30]])} opacity={still ? 0 : at(p, [[0, 0.5], [80, 0], [100, 0]])} />
  </Svg>
);

const ART: Record<EmptyKind, { Art: FC<ArtProps>; ms: number; ratio: number }> = {
  replays: { Art: Replays, ms: 7000, ratio: 194 / 146 },
  friends: { Art: Friends, ms: 8000, ratio: 198 / 138 },
  rooms: { Art: Rooms, ms: 2800, ratio: 238 / 138 },
};

/** Decorative: hidden from screen readers. Still when the system asks for reduced motion. */
export const EmptyIllustration: FC<{ kind: EmptyKind; width?: number }> = ({ kind, width = 216 }) => {
  const reduced = useReduceMotion();
  const { Art, ms, ratio } = ART[kind];
  const still = reduced !== false;
  const p = useCycle(ms, !still);
  return (
    <View
      testID={`empty-art-${kind}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height: width / ratio }}
    >
      <Art p={p} still={still} />
    </View>
  );
};
