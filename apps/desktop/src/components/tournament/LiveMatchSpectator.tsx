import type { FC } from 'react';
import { UltimateBoard } from '@/components/game/UltimateBoard';
import { useLiveMatchSpectator } from '@/hooks/useLiveMatchSpectator';

const noopMove = (): void => undefined;

export interface LiveMatchSpectatorProps {
  blueColor: string;
  redColor: string;
}

/**
 * Live board of the followed online game; visual parity with the AI Laboratory
 * mini-match viewer. Without live events it replays the latest recorded game.
 */
export const LiveMatchSpectator: FC<LiveMatchSpectatorProps> = ({ blueColor, redColor }) => {
  const { board, moveCount, xName, xAuthor, oName, oAuthor, status, resultLine, replay, pairings, followedKey, follow } =
    useLiveMatchSpectator();

  return (
    <div className="ff-viewer" data-testid="live-match-spectator">
      <div className="ff-players">
        {status === 'replay' && <span className="chip">Replay</span>}
        <span className="ff-player" style={{ color: 'var(--blue-text)' }}>
          X {xName || '-'}
          {xAuthor !== '' ? ` (${xAuthor})` : ''}
        </span>
        <span className="muted">vs</span>
        <span className="ff-player" style={{ color: 'var(--red-text)' }}>
          O {oName || '-'}
          {oAuthor !== '' ? ` (${oAuthor})` : ''}
        </span>
      </div>
      <div className="ff-board">
        <UltimateBoard
          game={board}
          blueColor={blueColor}
          redColor={redColor}
          canInteract={false}
          onMove={noopMove}
          showCoordinates={false}
          highlightLastMove
        />
      </div>
      <div className="ff-status t-mono" data-testid="spectator-status">
        {status === 'none' && 'No match to watch yet'}
        {status === 'running' && `Move ${moveCount} - ${board.turn === 'X' ? xName : oName} to move`}
        {status === 'finished' && (resultLine ?? 'Match finished')}
        {status === 'replay' && replay !== null && `Replay - move ${replay.step} / ${replay.total}${resultLine !== null ? ` - ${resultLine}` : ''}`}
      </div>

      {status === 'replay' && replay !== null && (
        <div className="row replay-controls">
          <button type="button" className="btn ghost sm" aria-label="First move" disabled={replay.step === 0} onClick={() => replay.setStep(0)}>
            |&lt;
          </button>
          <button type="button" className="btn ghost sm" aria-label="Previous move" disabled={replay.step === 0} onClick={() => replay.setStep(replay.step - 1)}>
            &lt;
          </button>
          <button type="button" className="btn ghost sm" aria-label="Next move" disabled={replay.step === replay.total} onClick={() => replay.setStep(replay.step + 1)}>
            &gt;
          </button>
          <button type="button" className="btn ghost sm" aria-label="Last move" disabled={replay.step === replay.total} onClick={() => replay.setStep(replay.total)}>
            &gt;|
          </button>
        </div>
      )}

      {pairings.length > 1 && (
        <div className="card match-list" aria-label="Live games">
          {pairings.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`match-row pick${p.key === followedKey ? ' watching' : ''}`}
              onClick={() => follow(p.key)}
            >
              <span className="match-names">
                {p.xName} vs {p.oName} <span className="muted">game {p.game}</span>
              </span>
              <span className={p.status === 'running' ? 'chip blue' : 'chip'}>{p.status === 'running' ? 'Live' : 'Finished'}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
