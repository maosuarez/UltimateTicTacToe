import { type FC, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TournamentMoveEvent } from '@ultimate-tricki/types';
import { initGame } from '@ultimate-tricki/game-core';
import { UltimateBoard } from './UltimateBoard';

export interface FastForwardViewerProps {
  /** The match being shown; null while none is running. */
  matchId: string | null;
  modelXName: string;
  modelOName: string;
  /**
   * Returns the newest frame of a match, or null. Called once per animation
   * frame, so it must be cheap and must not touch React state (a plain buffer read).
   */
  readFrame: (matchId: string) => TournamentMoveEvent | null;
  blueColor: string;
  redColor: string;
}

const EMPTY_BOARD = initGame();
const noop = (): void => undefined;

/**
 * Fast-forward view of a running tournament match. Pull-based: a
 * requestAnimationFrame loop reads the latest frame and renders it only when it
 * changed, so frames produced faster than the display are dropped (latest wins)
 * and a hidden window (rAF paused) builds no backlog. Purely presentational.
 */
export const FastForwardViewer: FC<FastForwardViewerProps> = ({
  matchId,
  modelXName,
  modelOName,
  readFrame,
  blueColor,
  redColor,
}) => {
  const { t } = useTranslation();
  const [frame, setFrame] = useState<TournamentMoveEvent | null>(null);
  // Always call the newest reader without restarting the loop when its identity changes.
  const readRef = useRef(readFrame);
  readRef.current = readFrame;

  useEffect(() => {
    setFrame(null);
    if (matchId === null) return;
    let rafId = 0;
    let shown: TournamentMoveEvent | null = null;
    const tick = (): void => {
      const latest = readRef.current(matchId);
      if (latest !== null && latest !== shown) {
        shown = latest;
        setFrame(latest);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [matchId]);

  const board = frame?.board ?? EMPTY_BOARD;
  const nextName = board.turn === 'X' ? modelXName : modelOName;

  return (
    <div className="ff-viewer" data-testid="fast-forward-viewer">
      <div className="ff-players">
        <span className="ff-player" style={{ color: 'var(--blue-text)' }}>X {modelXName || '-'}</span>
        <span className="muted">{t('common.vs')}</span>
        <span className="ff-player" style={{ color: 'var(--red-text)' }}>O {modelOName || '-'}</span>
      </div>
      <div className="ff-board">
        <UltimateBoard
          game={board}
          blueColor={blueColor}
          redColor={redColor}
          canInteract={false}
          onMove={noop}
          showCoordinates={false}
          highlightLastMove
        />
      </div>
      <div className="ff-status t-mono" data-testid="ff-status">
        {matchId === null
          ? t('play.noMatch')
          : frame === null
            ? t('play.waitingFirst')
            : t('play.moveToMove', { move: frame.moveNumber, name: nextName })}
      </div>
    </div>
  );
};
