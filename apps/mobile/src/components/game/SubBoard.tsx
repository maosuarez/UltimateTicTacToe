// React Native re-implementation of apps/web/src/components/game/SubBoard.tsx
// — same props/logic (active/locked highlighting, last-move + win-line
// markers), rendered with View/Pressable instead of DOM <div onClick>.
import type { FC } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import type { SubBoardState } from '@ultimate-tricki/types';
import { colors, radii } from '@ultimate-tricki/ui';
import { Mark } from './Mark';

interface SubBoardProps {
  sbIdx: number;
  sb: SubBoardState;
  isActive: boolean;
  isLocked: boolean;
  lastMove: { sb: number; cell: number } | null;
  onCellClick: (sbIdx: number, cellIdx: number) => void;
}

export const SubBoard: FC<SubBoardProps> = ({ sbIdx, sb, isActive, isLocked, lastMove, onCellClick }) => {
  const rows = [0, 1, 2];

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: isActive ? colors.blueDim : colors.bg, borderColor: isActive ? colors.blue : colors.border },
      ]}
    >
      <View style={styles.grid}>
        {rows.map((row) => (
          <View key={row} style={styles.row}>
            {rows.map((col) => {
              const cellIdx = row * 3 + col;
              const cell = sb.cells[cellIdx];
              const isLast = lastMove !== null && lastMove.sb === sbIdx && lastMove.cell === cellIdx;
              const inWin = sb.winLine !== null && sb.winLine.includes(cellIdx);
              const cellBg = isLast ? 'rgba(245,158,11,.15)' : inWin ? 'rgba(255,255,255,.04)' : colors.surface2;

              return (
                <Pressable
                  key={cellIdx}
                  testID={`cell-${sbIdx}-${cellIdx}`}
                  disabled={!isActive || Boolean(cell)}
                  onPress={() => onCellClick(sbIdx, cellIdx)}
                  style={[styles.cell, { backgroundColor: cellBg, borderColor: isLast ? 'rgba(245,158,11,.5)' : 'transparent' }]}
                >
                  {cell && <Mark player={cell} size="72%" />}
                  {isLast && <View style={styles.lastDot} />}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {sb.winner && sb.winner !== 'draw' && (
        <View style={styles.winnerOverlay} pointerEvents="none">
          <Mark player={sb.winner} size="90%" dim />
        </View>
      )}

      {isLocked && <View style={styles.lockedOverlay} pointerEvents="none" />}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    aspectRatio: 1,
    borderWidth: 1,
    borderRadius: radii.sm,
    padding: '5%',
  },
  grid: {
    flex: 1,
    flexDirection: 'column',
    gap: 3,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    gap: 3,
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lastDot: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(245,158,11,1)',
  },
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
  lockedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(8,8,10,.5)',
    borderRadius: radii.sm,
  },
});
