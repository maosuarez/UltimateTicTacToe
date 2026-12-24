import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import type { SubBoardState, Player } from '@ultimate-tricki/types';
import { Mark } from '../ui/Mark';
import { Cell } from './Cell';

interface SubBoardProps {
  sbIdx: number;
  sb: SubBoardState;
  isActive: boolean;
  isLocked: boolean;
  /** The board to play in, and it is this player's turn: its empty cells can be played. */
  playable: boolean;
  /** Player to move; shown as a preview on the cells that can be played. */
  turn: Player;
  /** Cell of the last move, when it was played here. */
  lastCell: number | null;
  /** Cell chosen and waiting for its confirmation, when it is here. */
  pendingCell: number | null;
  /** Cell reached with the Tab key, when it is here. */
  tabStop: number | null;
  onCellClick: (sbIdx: number, cellIdx: number) => void;
  blueColor: string;
  redColor: string;
  showCoordinates: boolean;
  highlightLastMove: boolean;
}

/** Memoized: a move only renders again the sub-boards it changes. */
export const SubBoard = memo(function SubBoard({
  sbIdx, sb, isActive, isLocked, playable: canPlay, turn, lastCell, pendingCell, tabStop, onCellClick, blueColor, redColor, showCoordinates, highlightLastMove,
}: SubBoardProps): React.ReactElement {
  const { t } = useTranslation();
  const board = sbIdx + 1;
  const state = sb.winner === 'draw' ? t('board.drawn') : sb.winner ? t('board.wonBy', { side: sb.winner }) : canPlay ? t('board.playable') : null;
  return (
    <div
      role="group"
      aria-label={[t('board.name', { board }), state].filter(Boolean).join(', ')}
      style={{
        position: 'relative',
        background: isActive ? 'rgba(59,130,246,.08)' : 'var(--bg)',
        border: `1px solid ${isActive ? 'var(--blue)' : 'var(--border)'}`,
        borderRadius: 8,
        // Fixed padding (not %) avoids sub-pixel rounding drift between renderers.
        padding: 6,
        boxSizing: 'border-box',
        minWidth: 0,
        minHeight: 0,
        boxShadow: isActive ? '0 0 0 1px var(--blue), 0 0 24px rgba(59,130,246,.18)' : 'none',
      }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gridTemplateRows: 'repeat(3, minmax(0, 1fr))', gap: 3, width: '100%', height: '100%' }}>
        {sb.cells.map((value, cellIdx) => {
          const playable = canPlay && !value;
          return (
            <Cell
              key={cellIdx}
              sbIdx={sbIdx}
              cellIdx={cellIdx}
              value={value}
              label={t('board.cell', { board, cell: cellIdx + 1, content: value ?? t(canPlay && pendingCell === cellIdx ? 'board.chosen' : 'board.empty') })}
              playable={playable}
              preview={playable ? turn : null}
              pending={playable && pendingCell === cellIdx}
              isTabStop={tabStop === cellIdx}
              isLast={highlightLastMove && lastCell === cellIdx}
              inWin={sb.winLine !== null && sb.winLine.includes(cellIdx)}
              showCoordinate={showCoordinates}
              blueColor={blueColor}
              redColor={redColor}
              onPlay={onCellClick}
            />
          );
        })}
      </div>

      {sb.winner && sb.winner !== 'draw' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, pointerEvents: 'none' }}>
          <Mark player={sb.winner} size="90%" dim animate blue={blueColor} red={redColor} />
        </div>
      )}

      {isLocked && <div style={{ position: 'absolute', inset: 0, background: 'var(--locked-overlay)', borderRadius: 8, pointerEvents: 'none' }} />}
    </div>
  );
});
