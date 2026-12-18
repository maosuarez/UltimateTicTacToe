// Ported from apps/desktop/src/components/game/SubBoard.tsx.
'use client';

import type { CSSProperties, FC } from 'react';
import type { SubBoardState } from '@ultimate-tricki/types';
import { Mark } from './Mark';

interface SubBoardProps {
  sbIdx: number;
  sb: SubBoardState;
  isActive: boolean;
  isLocked: boolean;
  lastMove: { sb: number; cell: number } | null;
  onCellClick: (sbIdx: number, cellIdx: number) => void;
  showCoordinates?: boolean;
  highlightLastMove?: boolean;
}

export const SubBoard: FC<SubBoardProps> = ({
  sbIdx,
  sb,
  isActive,
  isLocked,
  lastMove,
  onCellClick,
  showCoordinates = false,
  highlightLastMove = true,
}) => {
  const containerStyle: CSSProperties = {
    position: 'relative',
    background: isActive ? 'rgba(59,130,246,.08)' : 'var(--bg)',
    border: `1px solid ${isActive ? 'var(--blue)' : 'var(--border)'}`,
    borderRadius: 8,
    padding: 'var(--subboard-pad, 5%)',
    aspectRatio: '1 / 1',
    boxShadow: isActive ? '0 0 0 1px var(--blue), 0 0 24px rgba(59,130,246,.18)' : 'none',
  };

  const gridStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 'var(--cell-gap, 3px)',
    width: '100%',
    height: '100%',
  };

  return (
    <div style={containerStyle}>
      <div style={gridStyle}>
        {sb.cells.map((cell, cellIdx) => {
          const isLastRaw = lastMove !== null && lastMove.sb === sbIdx && lastMove.cell === cellIdx;
          const isLast = isLastRaw && highlightLastMove;
          const inWin = sb.winLine !== null && sb.winLine.includes(cellIdx);
          const cellBg = isLast ? 'rgba(245,158,11,.15)' : inWin ? 'rgba(255,255,255,.04)' : 'var(--surface-2)';

          const cellStyle: CSSProperties = {
            position: 'relative',
            background: cellBg,
            border: isLast ? '1px solid rgba(245,158,11,.5)' : '1px solid transparent',
            borderRadius: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: isActive && !cell ? 'pointer' : 'default',
            aspectRatio: '1 / 1',
          };

          return (
            <div
              key={cellIdx}
              style={cellStyle}
              data-testid={`cell-${sbIdx}-${cellIdx}`}
              onClick={() => {
                if (isActive && !cell) onCellClick(sbIdx, cellIdx);
              }}
            >
              {showCoordinates && !cell && (
                <span style={{
                  fontSize: 7,
                  color: 'var(--text-3)',
                  position: 'absolute',
                  top: 2,
                  left: 3,
                  userSelect: 'none',
                }}>
                  {cellIdx + 1}
                </span>
              )}
              {cell && <Mark player={cell} size="72%" />}
              {isLast && (
                <div style={{ position: 'absolute', top: 3, right: 3, width: 5, height: 5, borderRadius: '50%', background: 'rgba(245,158,11,1)' }} />
              )}
            </div>
          );
        })}
      </div>

      {sb.winner && sb.winner !== 'draw' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8 }}>
          <Mark player={sb.winner} size="90%" dim />
        </div>
      )}

      {isLocked && <div style={{ position: 'absolute', inset: 0, background: 'rgba(8,8,10,.5)', borderRadius: 8 }} />}
    </div>
  );
};
