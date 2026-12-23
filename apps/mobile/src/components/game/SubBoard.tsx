// React Native re-implementation of apps/web/src/components/game/SubBoard.tsx
// — same props/logic (active/locked highlighting, last-move + win-line
// markers), rendered with View/Pressable instead of DOM <div onClick>.
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Pressable, StyleSheet } from 'react-native';
import type { Player, SubBoardState } from '@ultimate-tricki/types';
import { colors, radii } from '@ultimate-tricki/ui';
import { usePlayerTones } from '../../theme/playerTones';
import { Mark } from './Mark';
import { CELL_BORDER, CELL_GAP, SB_BORDER, SB_PAD } from '../../utils/boardLayout';

interface SubBoardProps {
  sbIdx: number;
  sb: SubBoardState;
  turn: Player;
  /** The next move goes here: it takes the color of who plays. */
  isTarget: boolean;
  /** The next move goes here and is made on this phone. */
  isPlayable: boolean;
  /** Chosen, waiting for a second tap. */
  pendingCell: number | null;
  cellSize: number;
  subSize: number;
  lastMove: { sb: number; cell: number } | null;
  onCellClick: (sbIdx: number, cellIdx: number) => void;
}

export const SubBoard: FC<SubBoardProps> = ({ sbIdx, sb, turn, isTarget, isPlayable, pendingCell, cellSize, subSize, lastMove, onCellClick }) => {
  const { t } = useTranslation();
  const rows = [0, 1, 2];
  const tone = usePlayerTones()[turn];
  const winner = sb.winner === 'draw' ? null : sb.winner;
  const won = winner !== null;

  return (
    <View
      style={[
        styles.container,
        { width: subSize, height: subSize },
        { borderColor: isTarget ? tone.main : colors.bg },
      ]}
    >
      <View style={styles.grid}>
        {rows.map((row) => (
          <View key={row} style={styles.row}>
            {rows.map((col) => {
              const cellIdx = row * 3 + col;
              const cell = sb.cells[cellIdx];
              const isLast = lastMove !== null && lastMove.sb === sbIdx && lastMove.cell === cellIdx;
              const pending = pendingCell === cellIdx && !cell;
              const cellBg = won ? 'transparent' : isTarget ? tone.cell : colors.card;

              return (
                <Pressable
                  key={cellIdx}
                  testID={`cell-${sbIdx}-${cellIdx}`}
                  disabled={!isPlayable || Boolean(cell)}
                  accessibilityRole="button"
                  accessibilityLabel={cell ? t('board.cellMarked', { sb: sbIdx + 1, cell: cellIdx + 1, mark: cell }) : t(pending ? 'board.cellPending' : 'board.cell', { sb: sbIdx + 1, cell: cellIdx + 1 })}
                  onPress={() => onCellClick(sbIdx, cellIdx)}
                  style={[styles.cell, { width: cellSize, height: cellSize }, { backgroundColor: cellBg, borderColor: pending ? colors.text : isLast ? 'rgba(245,158,11,.7)' : 'transparent' }]}
                >
                  {cell && <View style={[styles.mark, won && styles.faded]}><Mark player={cell} size="72%" /></View>}
                  {pending && <View style={styles.mark}><Mark player={turn} size="72%" dim /></View>}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {won && (
        <View style={styles.winnerOverlay} pointerEvents="none">
          <Mark player={winner} size="84%" />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.bg,
    borderWidth: SB_BORDER,
    padding: SB_PAD,
    borderRadius: radii.sm,
  },
  grid: {
    flexDirection: 'column',
    gap: CELL_GAP,
  },
  row: {
    flexDirection: 'row',
    gap: CELL_GAP,
  },
  cell: {
    borderWidth: CELL_BORDER,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  // Under the big mark of who won the sub-board.
  faded: { opacity: 0.14 },
  winnerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
});
