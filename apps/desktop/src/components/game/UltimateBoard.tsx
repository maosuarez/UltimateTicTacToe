import { useCallback, useRef, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameState } from '@ultimate-tricki/types';
import { useBoardKeyboard } from '@/hooks/useBoardKeyboard';
import { SubBoard } from './SubBoard';

interface UltimateBoardProps {
  game: GameState;
  blueColor: string;
  redColor: string;
  canInteract: boolean;
  onMove: (sb: number, cell: number) => void;
  showCoordinates: boolean;
  highlightLastMove: boolean;
  /** The game is over: no sub-board is the one to play in any more. */
  finished?: boolean;
  /** Cell chosen and not played yet, when each move is confirmed. */
  pending?: { sb: number; cell: number } | null;
}

// minmax(0, 1fr) tracks + border-box keep the 3x3 grid exactly square: plain `1fr`
// has an `auto` minimum that lets aspect-ratio children push tracks past the frame.
const CONTAINER_STYLE: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gridTemplateRows: 'repeat(3, minmax(0, 1fr))',
  gap: 8,
  padding: 10,
  boxSizing: 'border-box',
  width: '100%',
  height: '100%',
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--r-lg)',
  aspectRatio: '1/1',
  boxShadow: 'var(--shadow-md)',
};

export const UltimateBoard: FC<UltimateBoardProps> = ({
  game, blueColor, redColor, canInteract, onMove, showCoordinates, highlightLastMove, finished = false, pending = null,
}) => {
  const { t } = useTranslation();
  const { tabStop, boardProps } = useBoardKeyboard(game);

  // Stable for the memoized sub-boards, whatever the parent passes on each render.
  const moveRef = useRef({ canInteract, onMove });
  moveRef.current = { canInteract, onMove };
  const playCell = useCallback((sb: number, cell: number): void => {
    if (moveRef.current.canInteract) moveRef.current.onMove(sb, cell);
  }, []);

  return (
    <div style={CONTAINER_STYLE} role="group" aria-label={t('board.label')} {...boardProps}>
      {game.sb.map((sb, i) => {
        const isActive = !finished && canInteract && (game.activeSb === null ? !sb.winner : game.activeSb === i);
        // The highlighted sub-board stays highlighted while it is the opponent's turn.
        const isTarget = !finished && (game.activeSb === null ? !sb.winner : game.activeSb === i);
        return (
          <SubBoard
            key={i}
            sbIdx={i}
            sb={sb}
            isActive={isTarget}
            isLocked={!finished && !isTarget && !sb.winner}
            playable={isActive}
            turn={game.turn}
            lastCell={game.lastMove?.sb === i ? game.lastMove.cell : null}
            pendingCell={pending?.sb === i ? pending.cell : null}
            tabStop={tabStop.sb === i ? tabStop.cell : null}
            onCellClick={playCell}
            blueColor={blueColor}
            redColor={redColor}
            showCoordinates={showCoordinates}
            highlightLastMove={highlightLastMove}
          />
        );
      })}
    </div>
  );
};
