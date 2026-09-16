// React Native re-implementation of apps/web/src/components/game/Board.tsx —
// same props/logic (activeSb -> which sub-board is playable), rendered as a
// 3x3 grid of nested flexbox rows instead of CSS grid (RN has no CSS grid).
import type { FC } from 'react';
import { View, StyleSheet } from 'react-native';
import type { GameState } from '@ultimate-tricki/types';
import { colors, radii } from '@ultimate-tricki/ui';
import { SubBoard } from './SubBoard';

interface BoardProps {
  game: GameState;
  canInteract: boolean;
  onMove: (sb: number, cell: number) => void;
}

export const Board: FC<BoardProps> = ({ game, canInteract, onMove }) => {
  const playCell = (sbIdx: number, cellIdx: number): void => {
    if (!canInteract) return;
    onMove(sbIdx, cellIdx);
  };

  const rows = [0, 1, 2];

  return (
    <View style={styles.container}>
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
    width: '100%',
    maxWidth: 560,
    aspectRatio: 1,
    flexDirection: 'column',
    gap: 8,
    padding: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
});
