import { memo, type CSSProperties } from 'react';
import type { CellValue, Player } from '@ultimate-tricki/types';
import { Mark } from '../ui/Mark';

interface CellProps {
  sbIdx: number;
  cellIdx: number;
  value: CellValue;
  label: string;
  playable: boolean;
  /** Player whose mark previews on hover and focus; only for a playable cell. */
  preview: Player | null;
  /** Chosen: the next click on it plays. */
  pending: boolean;
  isTabStop: boolean;
  isLast: boolean;
  inWin: boolean;
  showCoordinate: boolean;
  blueColor: string;
  redColor: string;
  onPlay: (sbIdx: number, cellIdx: number) => void;
}

/**
 * A cell that cannot be played is `aria-disabled` instead of `disabled`: it
 * keeps the focus, so the arrow keys can cross the whole board.
 */
export const Cell = memo(function Cell({
  sbIdx, cellIdx, value, label, playable, preview, pending, isTabStop, isLast, inWin, showCoordinate, blueColor, redColor, onPlay,
}: CellProps): React.ReactElement {
  const style: CSSProperties = {
    background: isLast ? 'rgba(245,158,11,.15)' : inWin ? 'rgba(255,255,255,.04)' : 'var(--surface-2)',
    // Constant 1px border + border-box: state changes only recolor it, never resize the cell.
    border: `1px solid ${isLast ? 'rgba(245,158,11,.5)' : 'transparent'}`,
    cursor: playable ? 'pointer' : 'default',
  };
  return (
    <button
      type="button"
      className={`board-cell${pending ? ' pending' : ''}`}
      style={style}
      data-testid={`cell-${sbIdx}-${cellIdx}`}
      data-cell={`${sbIdx}-${cellIdx}`}
      aria-label={label}
      aria-disabled={!playable}
      tabIndex={isTabStop ? 0 : -1}
      onClick={() => { if (playable) onPlay(sbIdx, cellIdx); }}
    >
      {showCoordinate && !value && <span className="board-coordinate" aria-hidden="true">{cellIdx + 1}</span>}
      {value && <Mark player={value} size="72%" blue={blueColor} red={redColor} />}
      {preview && !value && (
        <span className="cell-preview" aria-hidden="true"><Mark player={preview} size="72%" blue={blueColor} red={redColor} /></span>
      )}
      {isLast && <span style={{ position: 'absolute', top: 3, right: 3, width: 5, height: 5, borderRadius: '50%', background: 'rgba(245,158,11,1)' }} />}
    </button>
  );
});
