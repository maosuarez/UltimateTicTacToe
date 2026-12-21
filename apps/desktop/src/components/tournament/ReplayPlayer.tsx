import { useEffect, useRef } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { UltimateBoard } from '@/components/game';
import { Icon } from '@/components/ui';
import { REPLAY_SPEEDS, useMatchReplay } from '@/hooks/useMatchReplay';

export interface ReplayPlayerProps {
  matchId: string;
  modelXName: string;
  modelOName: string;
  blueColor: string;
  redColor: string;
}

const SB_LABELS = 'ABCDEFGHI';
const noop = (): void => undefined;

/** Loads one recorded match and steps through it: first/prev/play/next/last, scrubber, speed. */
export const ReplayPlayer: FC<ReplayPlayerProps> = ({ matchId, modelXName, modelOName, blueColor, redColor }) => {
  const { t } = useTranslation();
  const r = useMatchReplay(matchId);
  const rootRef = useRef<HTMLDivElement>(null);
  const ready = r.frame !== null;

  // The dashboard above pushes the board and its controls below the fold on a
  // 1280x720 window. Scroll once the replay has content: while it is loading
  // the page is too short to scroll anywhere.
  useEffect(() => {
    if (ready) rootRef.current?.scrollIntoView?.({ block: 'start' });
  }, [matchId, ready]);

  if (r.load.kind === 'loading') return <div className="card tournament-empty t-cap">{t('tournament.replayPlayer.loading')}</div>;
  if (r.load.kind !== 'ready' || r.frame === null) {
    return (
      <div className="tournament-alert err" role="alert" data-testid="replay-error">
        <Icon name="x" size={14} /> {r.load.kind === 'error' ? t(r.load.error) : t('tournament.replayPlayer.noData')}
        {r.load.kind === 'error' && <button className="btn ghost sm" onClick={r.retry} style={{ marginLeft: 8 }}>{t('common.retry')}</button>}
      </div>
    );
  }

  const { frame } = r;
  const { seed, timedOut } = r.load.replay;
  const notReproducible = timedOut ? 'timedOutHint' : seed === null ? 'legacyHint' : null;
  const mover = frame.move === null ? null : frame.move.player === 'X' ? modelXName : modelOName;
  const where = frame.move === null ? '' : `${SB_LABELS[frame.move.sb]}${frame.move.cell + 1}`;

  return (
    <div ref={rootRef} className="replay-player" data-testid="replay-player">
      <div className="replay-board">
        <UltimateBoard
          game={frame.board}
          blueColor={blueColor}
          redColor={redColor}
          canInteract={false}
          onMove={noop}
          showCoordinates={false}
          highlightLastMove
        />
      </div>
      {notReproducible !== null && (
        <div className="row" data-testid="not-reproducible">
          <span className="chip amber">{t('replayReproducible.badge')}</span>
          <span className="t-cap muted">{t(`replayReproducible.${notReproducible}`)}</span>
        </div>
      )}
      <div className="t-mono" data-testid="replay-status">
        {frame.move === null ? t('tournament.replayPlayer.start') : t('tournament.replayPlayer.moved', { move: frame.moveNumber, last: r.lastIndex, name: mover, where })}
      </div>
      <div className="row replay-controls">
        <button className="btn icon" title={t('tournament.replayPlayer.firstMove')} aria-label={t('tournament.replayPlayer.firstMove')} onClick={r.first} disabled={r.index === 0}>
          <Icon name="skip-b" size={14} />
        </button>
        <button className="btn icon" title={t('tournament.replayPlayer.previousMove')} aria-label={t('tournament.replayPlayer.previousMove')} onClick={r.prev} disabled={r.index === 0}>
          <Icon name="chev-r" size={14} style={{ transform: 'rotate(180deg)' }} />
        </button>
        <button className="btn icon primary" title={r.playing ? t('tournament.replayPlayer.pause') : t('tournament.replayPlayer.play')} aria-label={r.playing ? t('tournament.replayPlayer.pause') : t('tournament.replayPlayer.play')} onClick={r.togglePlay} disabled={r.lastIndex === 0}>
          <Icon name={r.playing ? 'pause' : 'play'} size={14} />
        </button>
        <button className="btn icon" title={t('tournament.replayPlayer.nextMove')} aria-label={t('tournament.replayPlayer.nextMove')} onClick={r.next} disabled={r.index >= r.lastIndex}>
          <Icon name="chev-r" size={14} />
        </button>
        <button className="btn icon" title={t('tournament.replayPlayer.lastMove')} aria-label={t('tournament.replayPlayer.lastMove')} onClick={r.last} disabled={r.index >= r.lastIndex}>
          <Icon name="skip-f" size={14} />
        </button>
        <div className="spacer" />
        {REPLAY_SPEEDS.map((s) => (
          <button key={s.label} className={`btn sm${r.speedMs === s.ms ? ' active' : ''}`} onClick={() => r.setSpeed(s.ms)}>
            {s.label}
          </button>
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={r.lastIndex}
        value={r.index}
        aria-label={t('tournament.replayPlayer.scrubber')}
        onChange={(e) => r.goTo(Number(e.target.value))}
        style={{ width: '100%', accentColor: blueColor }}
      />
    </div>
  );
};
