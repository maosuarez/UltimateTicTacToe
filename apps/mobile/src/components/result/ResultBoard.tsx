// The final position of the match, exactly as it ended: it shrinks from the size it
// was played at, and the line that decided it is drawn over the winning boards.
import type { FC, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { checkMetaWin } from '@ultimate-tricki/game-core';
import type { GameState } from '@ultimate-tricki/types';
import { colors, radii } from '@ultimate-tricki/ui';
import { appear, between, useEnter, type Motion } from '../../hooks/useEnter';
import { BOARD_BORDER, BOARD_PAD, SB_GAP, computeBoardLayout, type BoardLayout } from '../../utils/boardLayout';
import { SubBoard } from '../game/SubBoard';

const ROWS = [0, 1, 2];
const noop = (): void => {};

const Piece: FC<{ motion: Motion; place: number; decided: boolean; children: ReactNode }> = ({ motion, place, decided, children }) => {
  const winning = place >= 0;
  const value = useEnter(motion, winning ? 550 + place * 140 : 500, 450);
  // Without a winning line nothing steps back: the whole board tells the story.
  if (!decided) return <>{children}</>;
  const style = winning
    ? { zIndex: 1, transform: [{ scale: value.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 1.18, 1] }) }] }
    : { opacity: between(value, 1, 0.35) };
  return <Animated.View style={style}>{children}</Animated.View>;
};

const WinLine: FC<{ motion: Motion; line: number[]; layout: BoardLayout }> = ({ motion, line, layout }) => {
  const value = useEnter(motion, 1000, 450, Easing.inOut(Easing.quad));
  const centre = (i: number): number => BOARD_BORDER + BOARD_PAD + i * (layout.sub + SB_GAP) + layout.sub / 2;
  const [a, b] = [line[0], line[line.length - 1]];
  const [x1, y1, x2, y2] = [centre(a % 3), centre(Math.floor(a / 3)), centre(b % 3), centre(Math.floor(b / 3))];
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const past = layout.sub * 0.3;
  return (
    <Animated.View
      testID="result-line"
      style={[styles.line, {
        left: x1 - Math.cos(angle) * past - BOARD_BORDER,
        top: y1 - Math.sin(angle) * past - 3 - BOARD_BORDER,
        width: Math.hypot(x2 - x1, y2 - y1) + 2 * past,
        opacity: appear(value),
        transform: [{ rotate: `${angle}rad` }, { scaleX: value }],
      }]}
    />
  );
};

interface Props {
  game: GameState;
  motion: Motion;
  size: number;
  /** Size of the board during the match, where the movement starts. */
  playSize: number;
  /** How far below its place it starts. */
  drop: number;
}

export const ResultBoard: FC<Props> = ({ game, motion, size, playSize, drop }) => {
  const { t } = useTranslation();
  const shrink = useEnter(motion, 100, 550, Easing.out(Easing.back(1.1)));
  // The match's own minimum cell does not apply: nobody plays here.
  const layout = computeBoardLayout({ screenWidth: size, screenHeight: 10_000, chromeWidth: 0, chromeHeight: 0 });
  const { line } = checkMetaWin(game.sb.map((s) => s.winner));
  return (
    <Animated.View
      testID="result-board"
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('result.finalBoard')}
      style={{ transform: [{ translateY: between(shrink, drop, 0) }, { scale: between(shrink, playSize / layout.board, 1) }] }}
    >
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.board, { width: layout.board, height: layout.board }]}>
        {ROWS.map((row) => (
          <View key={row} style={styles.row}>
            {ROWS.map((col) => {
              const i = row * 3 + col;
              return (
                <Piece key={i} motion={motion} place={line?.indexOf(i) ?? -1} decided={line !== null}>
                  <SubBoard sbIdx={i} sb={game.sb[i]} turn={game.turn} isTarget={false} isPlayable={false} pendingCell={null} cellSize={layout.cell} subSize={layout.sub} lastMove={game.lastMove} onCellClick={noop} />
                </Piece>
              );
            })}
          </View>
        ))}
        {line !== null && <WinLine motion={motion} line={line} layout={layout} />}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  board: { gap: SB_GAP, padding: BOARD_PAD, backgroundColor: colors.surface, borderWidth: BOARD_BORDER, borderColor: colors.border, borderRadius: radii.md },
  row: { flexDirection: 'row', gap: SB_GAP },
  line: { position: 'absolute', zIndex: 2, height: 6, borderRadius: 3, backgroundColor: colors.text, transformOrigin: '0% 50%' },
});
