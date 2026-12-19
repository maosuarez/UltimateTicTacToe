// Ported from apps/desktop/src/components/game/SubBoard.tsx.
'use client';

import { memo, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { SubBoardState } from '@ultimate-tricki/types';
import { Cell } from './Cell';
import { Mark } from './Mark';

interface SubBoardProps {
  sbIdx: number;
  sb: SubBoardState;
  isActive: boolean;
  isLocked: boolean;
  /** Cell of the last move, when it was played here. */
  lastCell: number | null;
  /** Cell reached with the Tab key, when it is here. */
  tabStop: number | null;
  onCellClick: (sbIdx: number, cellIdx: number) => void;
  showCoordinates?: boolean;
  highlightLastMove?: boolean;
}

/** Memoized: a move only renders again the sub-boards it changes. */
export const SubBoard = memo(function SubBoard({
  sbIdx, sb, isActive, isLocked, lastCell, tabStop, onCellClick, showCoordinates = false, highlightLastMove = true,
}: SubBoardProps): React.ReactElement {
  const { t } = useTranslation();
  const board = sbIdx + 1;
  const containerStyle: CSSProperties = {
    position: 'relative',
    background: isActive ? 'rgba(59,130,246,.08)' : 'var(--bg)',
    border: `1px solid ${isActive ? 'var(--blue)' : 'var(--border)'}`,
    borderRadius: 8,
    padding: 'var(--subboard-pad, 5%)',
    aspectRatio: '1 / 1',
    boxShadow: isActive ? '0 0 0 1px var(--blue), 0 0 24px rgba(59,130,246,.18)' : 'none',
  };
  const state = sb.winner === 'draw' ? t('board.drawn') : sb.winner ? t('board.wonBy', { side: sb.winner }) : isActive ? t('board.playable') : null;

  return (
    <div style={containerStyle} role="group" aria-label={[t('board.name', { board }), state].filter(Boolean).join(', ')}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 'var(--cell-gap, 3px)', width: '100%', height: '100%' }}>
        {sb.cells.map((value, cellIdx) => (
          <Cell
            key={cellIdx}
            sbIdx={sbIdx}
            cellIdx={cellIdx}
            value={value}
            label={t('board.cell', { board, cell: cellIdx + 1, content: value ?? t('board.empty') })}
            playable={isActive && !value}
            isTabStop={tabStop === cellIdx}
            isLast={highlightLastMove && lastCell === cellIdx}
            inWin={sb.winLine !== null && sb.winLine.includes(cellIdx)}
            showCoordinate={showCoordinates}
            onPlay={onCellClick}
          />
        ))}
      </div>

      {sb.winner && sb.winner !== 'draw' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, pointerEvents: 'none' }}>
          <Mark player={sb.winner} size="90%" dim />
        </div>
      )}

      {isLocked && <div style={{ position: 'absolute', inset: 0, background: 'var(--locked-overlay)', borderRadius: 8, pointerEvents: 'none' }} />}
    </div>
  );
});
