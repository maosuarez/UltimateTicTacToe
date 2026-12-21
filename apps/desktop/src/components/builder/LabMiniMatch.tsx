import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const turnLabel = t(game.turn === 'X' ? 'builder.lab.blueToMove' : 'builder.lab.redToMove');

  return (
    <section className="lab-match" aria-label={t('builder.lab.matchLabel')}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="t-h3">{t('builder.lab.testBrain')}</span>
        <div className="row" style={{ gap: 6 }}>
          {status === 'running' ? (
            <button className="btn ghost sm" onClick={onStop}>
              <Icon name="pause" size={12} /> {t('builder.lab.stop')}
            </button>
          ) : (
            <button
              className="btn primary sm"
              disabled={disabledReason !== null}
              title={disabledReason ?? t('builder.lab.runHint')}
              onClick={onStart}
            >
              <Icon name="play" size={12} /> {t('builder.lab.testBrain')}
            </button>
          )}
          {onClose && (
            <button className="btn ghost icon lab-close" style={{ width: 28, height: 28, padding: 0 }} aria-label={t('builder.lab.close')} title={t('builder.lab.close')} onClick={onClose}>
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
        {status === 'idle' && t('builder.lab.idle')}
        {status === 'running' && t('builder.lab.moveTurn', { move: moveNumber, turn: turnLabel })}
        {status === 'finished' && (result ?? t('builder.lab.finished'))}
      </div>
    </section>
  );
};
