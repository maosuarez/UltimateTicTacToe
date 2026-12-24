'use client';

import type { FC } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';

const SPEED_OPTIONS = [
  { label: '0.5×', ms: 1600 },
  { label: '1×',   ms: 800  },
  { label: '2×',   ms: 400  },
] as const;

interface ReplayTransportProps {
  currentMoveIndex: number;
  totalMoves: number;
  isPlaying: boolean;
  playbackSpeed: number;
  onGoToStart: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onGoToEnd: () => void;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (index: number) => void;
  onSpeed: (ms: number) => void;
}

/** Step, play and scrub controls of a replay. */
export const ReplayTransport: FC<ReplayTransportProps> = ({
  currentMoveIndex, totalMoves, isPlaying, playbackSpeed,
  onGoToStart, onPrevious, onNext, onGoToEnd, onPlay, onPause, onSeek, onSpeed,
}) => {
  const { t } = useTranslation();
  const sliderValue = currentMoveIndex + 1;
  const atEnd = currentMoveIndex >= totalMoves - 1;

  return (
    <div className="card" style={{ padding: 14, marginTop: 14 }}>
      <div className="row wrap" style={{ marginBottom: 10 }}>
        <button className="btn icon" aria-label={t('a11y.replay.start')} onClick={onGoToStart} disabled={currentMoveIndex === -1}>
          <Icon name="skip-b" size={14} />
        </button>
        <button className="btn icon" aria-label={t('a11y.replay.previous')} onClick={onPrevious} disabled={currentMoveIndex === -1}>
          <Icon name="chev-r" size={14} style={{ transform: 'rotate(180deg)' }} />
        </button>
        {isPlaying ? (
          <button className="btn icon primary" aria-label={t('a11y.replay.pause')} onClick={onPause}>
            <Icon name="pause" size={14} />
          </button>
        ) : (
          <button className="btn icon primary" aria-label={t('a11y.replay.play')} onClick={onPlay} disabled={atEnd}>
            <Icon name="play" size={14} />
          </button>
        )}
        <button className="btn icon" aria-label={t('a11y.replay.next')} onClick={onNext} disabled={atEnd}>
          <Icon name="chev-r" size={14} />
        </button>
        <button className="btn icon" aria-label={t('a11y.replay.end')} onClick={onGoToEnd} disabled={atEnd}>
          <Icon name="skip-f" size={14} />
        </button>

        <div className="spacer" />
        <span className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)', userSelect: 'none' }}>
          <Trans i18nKey="replay.moveOf" values={{ current: Math.max(0, sliderValue), total: totalMoves }} components={{ b: <b style={{ color: 'var(--text)' }} /> }} />
        </span>
        <div className="spacer" />

        {SPEED_OPTIONS.map((opt) => (
          <button
            key={opt.label}
            aria-pressed={playbackSpeed === opt.ms}
            className="btn sm"
            style={playbackSpeed === opt.ms ? { background: 'var(--card-hi)' } : undefined}
            onClick={() => onSpeed(opt.ms)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <input
        type="range"
        aria-label={t('a11y.replay.position')}
        min={0}
        max={totalMoves}
        value={sliderValue}
        onChange={(e) => onSeek(Number(e.target.value) - 1)}
        style={{ width: '100%', accentColor: 'var(--blue)' }}
      />
    </div>
  );
};
