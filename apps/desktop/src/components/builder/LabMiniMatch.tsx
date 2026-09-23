import type { FC } from 'react';
import type { GameState } from '@ultimate-tricki/types';
import { UltimateBoard } from '@/components/game/UltimateBoard';
import { Icon } from '@/components/ui';

export type LabMatchStatus = 'idle' | 'running' | 'finished';

export interface LabMiniMatchProps {
  game: GameState;
  status: LabMatchStatus;
  moveNumber: number;
  result: string | null;
  /** Why "Test Brain" is disabled (the AST does not compile yet); null when it is available. */
  disabledReason: string | null;
  onStart: () => void;
  onStop: () => void;
  /** Closes the panel hosting the mini-match (x next to the run button). */
  onClose?: () => void;
  blueColor: string;
  redColor: string;
}

// Purely presentational: no IPC, no game loop. See LabPanel.tsx for the seam that wires this up.
const noopMove = (): void => {};

/** The "Test Brain" mini-match: a compact, non-interactive board plus run controls and a status line. */
export const LabMiniMatch: FC<LabMiniMatchProps> = ({
  game,
  status,
  moveNumber,
  result,
  disabledReason,
  onStart,
  onStop,
  onClose,
  blueColor,
  redColor,
}) => {
  const turnLabel = `${game.turn === 'X' ? 'Blue' : 'Red'} to move`;

  return (
    <section className="lab-match" aria-label="Test Brain mini-match">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="t-h3">Test Brain</span>
        <div className="row" style={{ gap: 6 }}>
          {status === 'running' ? (
            <button className="btn ghost sm" onClick={onStop}>
              <Icon name="pause" size={12} /> Stop
            </button>
          ) : (
            <button
              className="btn primary sm"
              disabled={disabledReason !== null}
              title={disabledReason ?? 'Run a quick match using the logic on the canvas'}
              onClick={onStart}
            >
              <Icon name="play" size={12} /> Test Brain
            </button>
          )}
          {onClose && (
            <button className="btn ghost icon lab-close" style={{ width: 28, height: 28, padding: 0 }} aria-label="Close test lab" title="Close test lab" onClick={onClose}>
              <Icon name="x" size={14} />
            </button>
          )}
        </div>
      </div>
      <div className="lab-board">
        <UltimateBoard
          game={game}
          blueColor={blueColor}
          redColor={redColor}
          canInteract={false}
          onMove={noopMove}
          showCoordinates={false}
          highlightLastMove
        />
      </div>
      <div className="t-cap lab-match-status">
        {status === 'idle' && 'Click Test Brain to run a quick match against a built-in opponent.'}
        {status === 'running' && `Move ${moveNumber} — ${turnLabel}`}
        {status === 'finished' && (result ?? 'Match finished')}
      </div>
    </section>
  );
};
