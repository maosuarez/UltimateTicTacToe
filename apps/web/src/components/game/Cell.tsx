'use client';

import { memo, type CSSProperties } from 'react';
import type { CellValue } from '@ultimate-tricki/types';
import { Mark } from './Mark';

interface CellProps {
  sbIdx: number;
  cellIdx: number;
  value: CellValue;
  label: string;
  playable: boolean;
  isTabStop: boolean;
  isLast: boolean;
  inWin: boolean;
  showCoordinate: boolean;
  onPlay: (sbIdx: number, cellIdx: number) => void;
}

/**
 * A cell that cannot be played is `aria-disabled` instead of `disabled`: it
 * keeps the focus, so the arrow keys can cross the whole board.
 */
export const Cell = memo(function Cell({ sbIdx, cellIdx, value, label, playable, isTabStop, isLast, inWin, showCoordinate, onPlay }: CellProps): React.ReactElement {
  const style: CSSProperties = {
    background: isLast ? 'rgba(245,158,11,.15)' : inWin ? 'rgba(255,255,255,.04)' : 'var(--surface-2)',
    border: isLast ? '1px solid rgba(245,158,11,.5)' : '1px solid transparent',
    cursor: playable ? 'pointer' : 'default',
  };
  return (
    <button
      type="button"
      className="board-cell"
      style={style}
      data-testid={`cell-${sbIdx}-${cellIdx}`}
      data-cell={`${sbIdx}-${cellIdx}`}
      aria-label={label}
      aria-disabled={!playable}
      tabIndex={isTabStop ? 0 : -1}
      onClick={() => { if (playable) onPlay(sbIdx, cellIdx); }}
    >
      {showCoordinate && !value && <span className="board-coordinate" aria-hidden="true">{cellIdx + 1}</span>}
      {value && <Mark player={value} size="72%" />}
      {isLast && (
        <span style={{ position: 'absolute', top: 3, right: 3, width: 5, height: 5, borderRadius: '50%', background: 'rgba(245,158,11,1)' }} />
      )}
    </button>
  );
});
