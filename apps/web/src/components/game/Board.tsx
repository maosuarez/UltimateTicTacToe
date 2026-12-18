// Ported from apps/desktop/src/components/game/UltimateBoard.tsx.
'use client';

import { useCallback, useRef, type CSSProperties, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameState } from '@ultimate-tricki/types';
import { useBoardKeyboard } from '@/hooks/useBoardKeyboard';
import { SubBoard } from './SubBoard';

interface BoardProps {
  game: GameState;
  canInteract: boolean;
  onMove: (sb: number, cell: number) => void;
  showCoordinates?: boolean;
  highlightLastMove?: boolean;
}

const CONTAINER_STYLE: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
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

export const Board: FC<BoardProps> = ({ game, canInteract, onMove, showCoordinates, highlightLastMove }) => {
  const { t } = useTranslation();
  const { tabStop, boardProps } = useBoardKeyboard(game);

  // Stable for the memoized sub-boards, whatever the parent passes on each render.
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const playCell = useCallback((sb: number, cell: number): void => onMoveRef.current(sb, cell), []);

  return (
    <div style={CONTAINER_STYLE} role="group" aria-label={t('board.label')} {...boardProps}>
      {game.sb.map((sb, i) => {
        const isActive = game.activeSb === null ? !sb.winner : game.activeSb === i;
        return (
          <SubBoard
            key={i}
            sbIdx={i}
            sb={sb}
            isActive={isActive && canInteract}
            isLocked={!isActive && !sb.winner}
            lastCell={game.lastMove?.sb === i ? game.lastMove.cell : null}
            tabStop={tabStop.sb === i ? tabStop.cell : null}
            onCellClick={playCell}
            showCoordinates={showCoordinates}
            highlightLastMove={highlightLastMove}
          />
        );
      })}
    </div>
  );
};
