import { type FC, useState } from 'react';
import type { GameState, Player } from '@ultimate-tricki/types';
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
}

export const UltimateBoard: FC<UltimateBoardProps> = ({
  game,
  blueColor,
  redColor,
  canInteract,
  onMove,
  showCoordinates,
  highlightLastMove,
  finished = false,
}) => {
  const [hover, setHover] = useState<{ sb: number; cell: number } | null>(null);

  const playCell = (sbIdx: number, cellIdx: number) => {
    if (!canInteract) return;
    onMove(sbIdx, cellIdx);
    setHover(null);
  };

  const hoverWithTurn: { sb: number; cell: number; turn: Player } | null =
    hover ? { ...hover, turn: game.turn } : null;

  // minmax(0, 1fr) tracks + border-box keep the 3x3 grid exactly square: plain `1fr`
  // has an `auto` minimum that lets aspect-ratio children push tracks past the frame.
  const containerStyle: React.CSSProperties = {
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

  return (
    <div style={containerStyle}>
      {game.sb.map((sb, i) => {
        const isActive =
          !finished && (game.activeSb === null ? !sb.winner : game.activeSb === i);
        const isLocked = !finished && !isActive && !sb.winner;

        return (
          <SubBoard
            key={i}
            sbIdx={i}
            sb={sb}
            isActive={isActive}
            isLocked={isLocked}
            lastMove={game.lastMove}
            onCellClick={playCell}
            hover={hoverWithTurn}
            setHover={setHover}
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
