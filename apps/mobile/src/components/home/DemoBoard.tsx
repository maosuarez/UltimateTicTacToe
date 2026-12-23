// A small board with a demo game, still or playing by itself: it shows what the app is about.
// Decorative, so screen readers skip it; still when the system asks for reduced motion.
import { memo, useEffect, useMemo, useRef, type FC } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { checkMetaWin, reconstructBoardState } from '@ultimate-tricki/game-core';
import type { Player } from '@ultimate-tricki/types';
import { colors } from '@ultimate-tricki/ui';
import { useDemoStep } from '../../hooks/useDemoStep';
import { XMark, OMark } from '../game/Mark';
import { DEMO_GAME } from './demoGame';

// Drawing units: 9 sub-boards of 30, 5 apart, inside a border of 5.
const CELL = 10;
const SUB = 3 * CELL;
const STEP = SUB + 5;
const VIEW = 3 * STEP + 5;

const subAt = (sb: number): { x: number; y: number } => ({ x: 5 + (sb % 3) * STEP, y: 5 + Math.floor(sb / 3) * STEP });
const cellAt = (sb: number, cell: number): { x: number; y: number } => ({
  x: subAt(sb).x + (cell % 3) * CELL + CELL / 2,
  y: subAt(sb).y + Math.floor(cell / 3) * CELL + CELL / 2,
});
const cross = (x: number, y: number, r: number): string => `M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`;
const ring = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

const SUBS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const GRID = SUBS.map((sb) => {
  const { x, y } = subAt(sb);
  return [CELL, 2 * CELL].map((d) => `M${x + d} ${y + 2}v${SUB - 4}M${x + 2} ${y + d}h${SUB - 4}`).join('');
}).join('');

const Drawing = memo<{ step: number }>(({ step }) => {
  const game = useMemo(() => reconstructBoardState(DEMO_GAME, step - 1), [step]);
  const over = checkMetaWin(game.sb.map((s) => s.winner));
  // The marks of one player are a single path, so a move redraws very little.
  const marks = (player: Player, decided: boolean): string =>
    game.sb.flatMap((s, sb) => ((s.winner !== null) !== decided ? [] : s.cells.map((c, cell) => {
      const { x, y } = cellAt(sb, cell);
      return c !== player ? '' : player === 'X' ? cross(x, y, 2.6) : ring(x, y, 2.9);
    }))).join('');
  const big = (player: Player): string => SUBS.filter((sb) => game.sb[sb].winner === player).map((sb) => {
    const { x, y } = subAt(sb);
    return player === 'X' ? cross(x + SUB / 2, y + SUB / 2, 9) : ring(x + SUB / 2, y + SUB / 2, 10);
  }).join('');
  const playable = (sb: number): boolean => over.winner === null && game.sb[sb].winner === null && (game.activeSb === null || game.activeSb === sb);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW} ${VIEW}`} fill="none" strokeLinecap="round">
      <Rect x={0.5} y={0.5} width={VIEW - 1} height={VIEW - 1} rx={8} fill={colors.surface} stroke={colors.borderHi} />
      {SUBS.map((sb) => {
        const winning = over.line?.includes(sb) ?? false;
        return (
          <Rect
            key={sb} {...subAt(sb)} width={SUB} height={SUB} rx={3}
            fill={winning ? (over.winner === 'X' ? colors.blueDim : colors.redDim) : playable(sb) ? colors.blueDim : colors.bg}
            stroke={winning ? (over.winner === 'X' ? colors.blue : colors.red) : playable(sb) ? colors.blue : colors.border}
          />
        );
      })}
      <Path d={GRID} stroke={colors.borderHi} strokeWidth={0.8} />
      <Path d={marks('X', true)} stroke={colors.blue} strokeWidth={1.4} opacity={0.25} />
      <Path d={marks('O', true)} stroke={colors.red} strokeWidth={1.4} opacity={0.25} />
      <Path d={marks('X', false)} stroke={colors.blue} strokeWidth={1.6} />
      <Path d={marks('O', false)} stroke={colors.red} strokeWidth={1.6} />
      <Path d={big('X')} stroke={colors.blue} strokeWidth={4} />
      <Path d={big('O')} stroke={colors.red} strokeWidth={4} />
    </Svg>
  );
});

/** The mark just played, landing on its cell. */
const Landing: FC<{ step: number; size: number }> = ({ step, size }) => {
  const drop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    drop.setValue(0);
    const landing = Animated.timing(drop, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    landing.start();
    return () => landing.stop();
  }, [step, drop]);
  const { sb, cell, by } = DEMO_GAME[step - 1];
  const { x, y } = cellAt(sb, cell);
  const box = (size * CELL * 2) / VIEW;
  const MarkOf = by === 'X' ? XMark : OMark;
  return (
    <Animated.View
      style={{
        position: 'absolute', left: (x * size) / VIEW - box / 2, top: (y * size) / VIEW - box / 2,
        opacity: drop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0.8, 0] }),
        transform: [{ scale: drop.interpolate({ inputRange: [0, 1], outputRange: [2, 0.6] }) }],
      }}
    >
      <MarkOf size={box} />
    </Animated.View>
  );
};

/** Moves on the still board: a game half way, with boards already won by both. */
const STILL_STEP = 37;

const Playing: FC<{ size: number }> = ({ size }) => {
  const step = useDemoStep(DEMO_GAME.length);
  return (
    <>
      <Drawing step={step} />
      {step > 0 && step < DEMO_GAME.length && <Landing step={step} size={size} />}
    </>
  );
};

export const DemoBoard: FC<{ size: number; still?: boolean }> = ({ size, still = false }) => (
  <View testID="demo-board" style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none">
    {still ? <Drawing step={STILL_STEP} /> : <Playing size={size} />}
  </View>
);
