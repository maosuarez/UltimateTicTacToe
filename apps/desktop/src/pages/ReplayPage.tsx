import React from 'react';
import { Icon } from '../components/ui';
import { UltimateBoard } from '../components/game';
import type { MoveHistory } from '@ultimate-tricki/types';
import type { ReplayRequest } from '../types/replay.types';
import { useReplay } from '@/hooks/useReplay';
import { useTranslation } from 'react-i18next';
import { ReplayStatus } from '../components/replay/ReplayStatus';
import { ReplaySummary } from '../components/replay/ReplaySummary';
import { ReplayMoveButton } from '../components/replay/ReplayMoveButton';

interface ViewReplayProps {
  blueColor: string;
  redColor: string;
  replay: ReplayRequest | null;
  onBack: () => void;
}

const SUB_BOARD_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;

function moveLabel(move: MoveHistory): string {
  return `${SUB_BOARD_LABELS[move.sb]}${move.cell + 1}`;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

interface SpeedOption {
  label: string;
  ms: number;
}

const SPEED_OPTIONS: SpeedOption[] = [
  { label: '0.5×', ms: 1600 },
  { label: '1×',   ms: 800  },
  { label: '2×',   ms: 400  },
];

interface MovePair {
  n: number;
  xMove: MoveHistory | null;
  oMove: MoveHistory | null;
}

function buildMovePairs(moves: MoveHistory[]): MovePair[] {
  const pairs: MovePair[] = [];
  let i = 0;
  let pairN = 1;

  while (i < moves.length) {
    const current = moves[i];
    if (current.by === 'X') {
      const next = moves[i + 1];
      pairs.push({
        n: pairN++,
        xMove: current,
        oMove: next?.by === 'O' ? next : null,
      });
      i += next?.by === 'O' ? 2 : 1;
    } else {
      pairs.push({ n: pairN++, xMove: null, oMove: current });
      i += 1;
    }
  }

  return pairs;
}

export function ViewReplay({
  blueColor,
  redColor,
  replay,
  onBack,
}: ViewReplayProps): React.ReactElement {
  const {
    matchId: storeMatchId,
    moves,
    currentMoveIndex,
    isPlaying,
    isLoading,
    error,
    currentBoardState,
    playbackSpeed,
    goToMove,
    goToNext,
    goToPrevious,
    goToStart,
    goToEnd,
    play,
    pause,
    setPlaybackSpeed,
    retry,
  } = useReplay(replay?.match.id ?? null, replay?.match ?? null, replay?.moves ?? null);
  const { t } = useTranslation();
  const matchMeta = replay?.match ?? null;

  const moveListRef = React.useRef<HTMLDivElement>(null);
  const activeMoveRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    activeMoveRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [currentMoveIndex]);

  const currentMove = currentMoveIndex >= 0 ? moves[currentMoveIndex] : null;
  const movePairs   = buildMovePairs(moves);

  if (!replay || !matchMeta) return <ReplayStatus message={t('replayPage.noMatch')} onBack={onBack} />;
  if (isLoading) {
    return (
      <div className="fade-in" style={{ padding: 28, height: '100%', display: 'grid', placeItems: 'center' }}>
        <div className="t-cap">Loading replay…</div>
      </div>
    );
  }
  if (error) return <ReplayStatus tone="error" message={t(error)} onBack={onBack} onRetry={retry} />;
  // The store still holds the previous match for one render after a change.
  if (!currentBoardState || storeMatchId !== matchMeta.id) return <></>;
  if (moves.length === 0) return <ReplayStatus message={t('replayPage.noMoves')} onBack={onBack} />;

  const totalMoves    = moves.length;
  const sliderValue   = currentMoveIndex + 1;
  const title         = `${matchMeta.playerXName} vs ${matchMeta.playerOName}`;
  const dateLabel     = formatDate(matchMeta.endedAt);
  const durationLabel = formatDuration(matchMeta.durationSeconds);

  return (
    <div
      className="fade-in game-grid"
      style={{ gap: 14, padding: 14, height: '100%', overflow: 'hidden' }}
    >
      <div className="sr-only" role="status" data-testid="replay-announcer">
        {currentMove
          ? t('board.announce.move', { name: currentMove.by === 'X' ? matchMeta.playerXName : matchMeta.playerOName, board: currentMove.sb + 1, cell: currentMove.cell + 1 })
          : t('a11y.replay.initial')}
      </div>
      {/* LEFT PANEL */}
      <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        {/* Match info */}
        <div className="card" style={{ padding: 14 }}>
          <div className="row" style={{ marginBottom: 8 }}>
            <button className="btn sm ghost" aria-label={t('common.back')} onClick={onBack}>
              <Icon name="arrow-l" size={13} />
            </button>
            <span className="chip blue">REPLAY</span>
          </div>
          <h1 className="t-h3">{title}</h1>
          <div className="t-cap" style={{ marginTop: 2 }}>
            {matchMeta.mode.toUpperCase()} · {dateLabel} · {durationLabel}
          </div>
          <ReplaySummary match={matchMeta} terminationReason={replay.terminationReason} timeControl={replay.timeControl} totalMoves={totalMoves} />
        </div>

        {/* Current move metadata */}
        <div className="card" style={{ padding: 14 }}>
          <div className="t-tag" style={{ marginBottom: 10 }}>Current Move</div>
          {currentMove ? (
            <>
              <div className="row" style={{ marginBottom: 8, gap: 8, fontSize: 12 }}>
                <span className="muted">Turn</span>
                <div className="spacer" />
                <b>{currentMove.n}</b>
              </div>
              <div className="row" style={{ marginBottom: 8, gap: 8, fontSize: 12 }}>
                <span className="muted">Player</span>
                <div className="spacer" />
                <span
                  className="chip"
                  style={{ background: currentMove.by === 'X' ? 'var(--blue-fill)' : 'var(--red-fill)', color: '#fff' }}
                >
                  {currentMove.by === 'X' ? matchMeta.playerXName : matchMeta.playerOName}
                </span>
              </div>
              <div className="row" style={{ gap: 8, fontSize: 12 }}>
                <span className="muted">Position</span>
                <div className="spacer" />
                <code
                  style={{
                    background: 'var(--surface)',
                    borderRadius: 4,
                    padding: '2px 6px',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                  }}
                >
                  {moveLabel(currentMove)}
                </code>
              </div>
            </>
          ) : (
            <div className="t-cap" style={{ color: 'var(--text-3)' }}>
              Initial board state
            </div>
          )}
        </div>
      </div>

      {/* CENTER — Board + transport controls */}
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {/* Board */}
        <div className="board-host">
          <div className="board-frame">
            <UltimateBoard
              game={currentBoardState}
              blueColor={blueColor}
              redColor={redColor}
              canInteract={false}
              onMove={() => {}}
              showCoordinates={false}
              highlightLastMove={true}
              finished={currentMoveIndex >= totalMoves - 1}
            />
          </div>
        </div>

        {/* Transport controls */}
        <div className="card" style={{ padding: 14, marginTop: 14 }}>
          {/* Buttons row */}
          <div className="row" style={{ marginBottom: 10 }}>
            {/* Go to start */}
            <button
              className="btn icon"
              aria-label={t('a11y.replay.start')}
              onClick={goToStart}
              disabled={currentMoveIndex === -1}
            >
              <Icon name="skip-b" size={14} />
            </button>

            {/* Previous move */}
            <button
              className="btn icon"
              aria-label={t('a11y.replay.previous')}
              onClick={() => { pause(); goToPrevious(); }}
              disabled={currentMoveIndex === -1}
            >
              <Icon name="chev-r" size={14} style={{ transform: 'rotate(180deg)' }} />
            </button>

            {/* Play / Pause */}
            {isPlaying ? (
              <button className="btn icon primary" aria-label={t('a11y.replay.pause')} onClick={pause}>
                <Icon name="pause" size={14} />
              </button>
            ) : (
              <button
                className="btn icon primary"
                aria-label={t('a11y.replay.play')}
                onClick={play}
                disabled={currentMoveIndex >= totalMoves - 1}
              >
                <Icon name="play" size={14} />
              </button>
            )}

            {/* Next move */}
            <button
              className="btn icon"
              aria-label={t('a11y.replay.next')}
              onClick={() => { pause(); goToNext(); }}
              disabled={currentMoveIndex >= totalMoves - 1}
            >
              <Icon name="chev-r" size={14} />
            </button>

            {/* Go to end */}
            <button
              className="btn icon"
              aria-label={t('a11y.replay.end')}
              onClick={goToEnd}
              disabled={currentMoveIndex >= totalMoves - 1}
            >
              <Icon name="skip-f" size={14} />
            </button>

            <div className="spacer" />

            {/* Move counter */}
            <span
              className="t-mono"
              style={{ fontSize: 12, color: 'var(--text-2)', userSelect: 'none' }}
            >
              Move <b style={{ color: 'var(--text)' }}>{Math.max(0, sliderValue)}</b> / {totalMoves}
            </span>

            <div className="spacer" />

            {/* Speed selector */}
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                aria-pressed={playbackSpeed === opt.ms}
                className="btn sm"
                style={
                  playbackSpeed === opt.ms
                    ? { background: 'var(--card-hi)' }
                    : undefined
                }
                onClick={() => setPlaybackSpeed(opt.ms)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Timeline slider */}
          <input
            type="range"
            aria-label={t('a11y.replay.position')}
            min={0}
            max={totalMoves}
            value={sliderValue}
            onChange={(e) => {
              pause();
              goToMove(Number(e.target.value) - 1);
            }}
            style={{ width: '100%', accentColor: blueColor }}
          />
        </div>
      </div>

      {/* RIGHT — Move list */}
      <div
        className="card game-panel-right"
        style={{ padding: 14, display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <div className="t-tag" style={{ marginBottom: 10 }}>Moves</div>
        <div
          ref={moveListRef}
          style={{
            display: 'grid',
            gridTemplateColumns: 'auto 1fr 1fr',
            rowGap: 3,
            fontSize: 12,
            fontFamily: 'var(--font-mono)',
            overflow: 'auto',
            minHeight: 0,
          }}
        >
          {movePairs.map((pair, pairIdx) => {
            const xMoveIdx = pair.xMove ? moves.findIndex((m) => m === pair.xMove) : -1;
            const oMoveIdx = pair.oMove ? moves.findIndex((m) => m === pair.oMove) : -1;
            const xActive  = xMoveIdx === currentMoveIndex;
            const oActive  = oMoveIdx === currentMoveIndex;

            return (
              <React.Fragment key={pairIdx}>
                <div style={{ color: 'var(--text-3)', padding: '4px 8px 4px 0' }}>
                  {pair.n}.
                </div>

                {pair.xMove ? (
                  <ReplayMoveButton
                    buttonRef={xActive ? activeMoveRef : undefined}
                    label={moveLabel(pair.xMove)}
                    color="var(--blue-text)"
                    active={xActive}
                    onSelect={() => { pause(); goToMove(xMoveIdx); }}
                  />
                ) : <div style={{ padding: '4px 8px' }}>—</div>}
                {pair.oMove ? (
                  <ReplayMoveButton
                    buttonRef={oActive ? activeMoveRef : undefined}
                    label={moveLabel(pair.oMove)}
                    color="var(--red-text)"
                    active={oActive}
                    onSelect={() => { pause(); goToMove(oMoveIdx); }}
                  />
                ) : <div style={{ padding: '4px 8px' }}>—</div>}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
