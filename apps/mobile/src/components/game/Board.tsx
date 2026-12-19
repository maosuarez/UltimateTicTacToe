// React Native re-implementation of apps/web/src/components/game/Board.tsx —
// same props/logic (activeSb -> which sub-board is playable), rendered as a
// 3x3 grid of nested flexbox rows instead of CSS grid (RN has no CSS grid).
import type { FC } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameState } from '@ultimate-tricki/types';
import { colors, radii } from '@ultimate-tricki/ui';
import { SubBoard } from './SubBoard';
import { BOARD_BORDER, BOARD_PAD, SB_GAP, computeBoardLayout } from '../../utils/boardLayout';

/** Width and height the screen keeps for everything that is not the board (insets are added here). */
export interface BoardChrome {
  width: number;
  height: number;
}

interface BoardProps {
  game: GameState;
  canInteract: boolean;
  onMove: (sb: number, cell: number) => void;
  chrome?: BoardChrome;
}

export const Board: FC<BoardProps> = ({ game, canInteract, onMove, chrome = { width: 12, height: 0 } }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const layout = computeBoardLayout({
    screenWidth: width,
    screenHeight: height,
    chromeWidth: chrome.width + insets.left + insets.right,
    chromeHeight: chrome.height + insets.top + insets.bottom,
  });
  const playCell = (sbIdx: number, cellIdx: number): void => {
    if (!canInteract) return;
    onMove(sbIdx, cellIdx);
  };

  const rows = [0, 1, 2];

  return (
    <View style={[styles.container, { width: layout.board, height: layout.board }]} testID="board">
      {rows.map((row) => (
        <View key={row} style={styles.row}>
          {rows.map((col) => {
            const i = row * 3 + col;
            const sb = game.sb[i];
            const isActive = game.activeSb === null ? !sb.winner : game.activeSb === i;
            const isLocked = !isActive && !sb.winner;

            return (
              <SubBoard
                key={i}
                sbIdx={i}
                sb={sb}
                isActive={isActive && canInteract}
                isLocked={isLocked}
                cellSize={layout.cell}
                subSize={layout.sub}
                lastMove={game.lastMove}
                onCellClick={playCell}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignSelf: 'center',
    flexDirection: 'column',
    gap: SB_GAP,
    padding: BOARD_PAD,
    backgroundColor: colors.surface,
    borderWidth: BOARD_BORDER,
    borderColor: colors.border,
    borderRadius: radii.lg,
  },
  row: {
    flexDirection: 'row',
    gap: SB_GAP,
  },
});
