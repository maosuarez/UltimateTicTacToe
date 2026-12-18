// Ported from apps/desktop/src/components/game/UltimateBoard.tsx.
'use client';

import type { CSSProperties, FC } from 'react';
import type { GameState } from '@ultimate-tricki/types';
import { SubBoard } from './SubBoard';

interface BoardProps {
  game: GameState;
  canInteract: boolean;
  onMove: (sb: number, cell: number) => void;
  showCoordinates?: boolean;
  highlightLastMove?: boolean;
}

export const Board: FC<BoardProps> = ({ game, canInteract, onMove, showCoordinates, highlightLastMove }) => {
  const playCell = (sbIdx: number, cellIdx: number): void => {
    if (!canInteract) return;
    onMove(sbIdx, cellIdx);
  };

  const containerStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 'var(--board-gap, 8px)',
    padding: 'var(--board-pad, 10px)',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--r-lg)',
    aspectRatio: '1 / 1',
    boxShadow: 'var(--shadow-md)',
    width: '100%',
    maxWidth: 560,
  };

  return (
    <div style={containerStyle}>
      {game.sb.map((sb, i) => {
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
            showCoordinates={showCoordinates}
            highlightLastMove={highlightLastMove}
          />
        );
      })}
    </div>
  );
};
