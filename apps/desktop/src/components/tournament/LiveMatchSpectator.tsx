import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const { board, moveCount, xName, xAuthor, oName, oAuthor, status, resultLine, replay, pairings, followedKey, follow } =
    useLiveMatchSpectator();

  return (
    <div className="ff-viewer" data-testid="live-match-spectator">
      <div className="ff-players">
        {status === 'replay' && <span className="chip">{t('tournament.spectator.replay')}</span>}
        <span className="ff-player" style={{ color: 'var(--blue-text)' }}>
          X {xName || '-'}
          {xAuthor !== '' ? ` (${xAuthor})` : ''}
        </span>
        <span className="muted">{t('common.vs')}</span>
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
        {status === 'none' && t('tournament.spectator.none')}
        {status === 'running' && t('play.moveToMove', { move: moveCount, name: board.turn === 'X' ? xName : oName })}
        {status === 'finished' && (resultLine ?? t('tournament.spectator.finished'))}
        {status === 'replay' && replay !== null && (resultLine !== null
          ? t('tournament.spectator.replayStepResult', { step: replay.step, total: replay.total, result: resultLine })
          : t('tournament.spectator.replayStep', { step: replay.step, total: replay.total }))}
      </div>

      {status === 'replay' && replay !== null && (
        <div className="row replay-controls">
          <button type="button" className="btn ghost sm" aria-label={t('tournament.spectator.firstMove')} disabled={replay.step === 0} onClick={() => replay.setStep(0)}>
            |&lt;
          </button>
          <button type="button" className="btn ghost sm" aria-label={t('tournament.spectator.previousMove')} disabled={replay.step === 0} onClick={() => replay.setStep(replay.step - 1)}>
            &lt;
          </button>
          <button type="button" className="btn ghost sm" aria-label={t('tournament.spectator.nextMove')} disabled={replay.step === replay.total} onClick={() => replay.setStep(replay.step + 1)}>
            &gt;
          </button>
          <button type="button" className="btn ghost sm" aria-label={t('tournament.spectator.lastMove')} disabled={replay.step === replay.total} onClick={() => replay.setStep(replay.total)}>
            &gt;|
          </button>
        </div>
      )}

      {pairings.length > 1 && (
        <div className="card match-list" aria-label={t('tournament.spectator.liveGames')}>
          {pairings.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`match-row pick${p.key === followedKey ? ' watching' : ''}`}
              onClick={() => follow(p.key)}
            >
              <span className="match-names">
                {t('game.versus', { x: p.xName, o: p.oName })} <span className="muted">{t('tournament.spectator.game', { n: p.game })}</span>
              </span>
              <span className={p.status === 'running' ? 'chip blue' : 'chip'}>{p.status === 'running' ? t('tournament.spectator.live') : t('tournament.spectator.finishedChip')}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
