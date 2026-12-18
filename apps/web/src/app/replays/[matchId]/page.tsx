// Ported from apps/desktop/src/pages/ReplayPage.tsx.
// Desktop received `matchId`/`matchMeta` as props from its SPA router; here
// `matchId` comes from the dynamic route param and `matchMeta` is fetched
// via supabaseService.matches.getMatch before handing both to useReplay
// (same hook signature as desktop). blueColor/redColor props are dropped in
// favor of the var(--blue)/var(--red) tokens Board/Mark already default to.
'use client';

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Icon } from '@/components/ui';
import { Board } from '@/components/game/Board';
import { useReplay } from '@/hooks/useReplay';
import { supabaseService } from '@/services/supabase.service';
import type { RemoteMatch } from '@/types/match.types';
import type { MoveHistory } from '@ultimate-tricki/types';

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
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

interface SpeedOption {
  label: string;
  ms: number;
}

const SPEED_OPTIONS: SpeedOption[] = [
  { label: '0.5×', ms: 1600 },
  { label: '1×', ms: 800 },
  { label: '2×', ms: 400 },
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
      pairs.push({ n: pairN++, xMove: current, oMove: next?.by === 'O' ? next : null });
      i += next?.by === 'O' ? 2 : 1;
    } else {
      pairs.push({ n: pairN++, xMove: null, oMove: current });
      i += 1;
    }
  }

  return pairs;
}

export default function ReplayPage(): React.ReactElement {
  const router = useRouter();
  const params = useParams<{ matchId: string }>();
  const matchId = params.matchId;

  const [matchMeta, setMatchMeta] = React.useState<RemoteMatch | null>(null);
  const [metaError, setMetaError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setMatchMeta(null);
    setMetaError(null);
    supabaseService.matches
      .getMatch(matchId)
      .then((m) => { if (!cancelled) setMatchMeta(m); })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err !== null && typeof err === 'object' && 'message' in err ? (err as { message: string }).message : String(err);
        setMetaError(msg);
      });
    return () => { cancelled = true; };
  }, [matchId]);

  const {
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
  } = useReplay(matchId, matchMeta);

  const moveListRef = React.useRef<HTMLDivElement>(null);
  const activeMoveRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    activeMoveRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [currentMoveIndex]);

  const currentMove = currentMoveIndex >= 0 ? moves[currentMoveIndex] : null;
  const movePairs = buildMovePairs(moves);

  if (metaError) {
    return (
      <div className="fade-in" style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div className="t-cap" style={{ color: 'var(--red)' }}>Error loading match: {metaError}</div>
        <button className="btn ghost sm" onClick={() => router.push('/replays')}>
          <Icon name="arrow-l" size={13} /> Back
        </button>
      </div>
    );
  }

  if (!matchMeta || isLoading) {
    return (
      <div className="fade-in" style={{ padding: 28, display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        <div className="t-cap">Loading replay…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fade-in" style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div className="t-cap" style={{ color: 'var(--red)' }}>Error loading replay: {error}</div>
        <button className="btn ghost sm" onClick={() => router.push('/replays')}>
          <Icon name="arrow-l" size={13} /> Back
        </button>
      </div>
    );
  }

  if (!currentBoardState) return <></>;

  const totalMoves = moves.length;
  const sliderValue = currentMoveIndex + 1;
  const title = `${matchMeta.playerXName} vs ${matchMeta.playerOName}`;
  const dateLabel = formatDate(matchMeta.endedAt);
  const durationLabel = formatDuration(matchMeta.durationSeconds);

  return (
    <div className="fade-in game-grid" style={{ gap: 14, padding: 14 }}>
      {/* LEFT PANEL */}
      <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        <div className="card" style={{ padding: 14 }}>
          <div className="row" style={{ marginBottom: 8 }}>
            <button className="btn sm ghost" onClick={() => router.push('/replays')}>
              <Icon name="arrow-l" size={13} />
            </button>
            <span className="chip blue">REPLAY</span>
          </div>
          <div className="t-h3">{title}</div>
          <div className="t-cap" style={{ marginTop: 2 }}>
            {matchMeta.mode.toUpperCase()} · {dateLabel} · {durationLabel}
          </div>
        </div>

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
                <span className="chip" style={{ background: currentMove.by === 'X' ? 'var(--blue)' : 'var(--red)', color: '#fff' }}>
                  {currentMove.by === 'X' ? matchMeta.playerXName : matchMeta.playerOName}
                </span>
              </div>
              <div className="row" style={{ gap: 8, fontSize: 12 }}>
                <span className="muted">Position</span>
                <div className="spacer" />
                <code style={{ background: 'var(--surface)', borderRadius: 4, padding: '2px 6px', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                  {moveLabel(currentMove)}
                </code>
              </div>
            </>
          ) : (
            <div className="t-cap" style={{ color: 'var(--text-3)' }}>Initial board state</div>
          )}
        </div>
      </div>

      {/* CENTER — Board + transport controls */}
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div style={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 0 }}>
          <div style={{ width: 'min(100%, calc(100vh - 280px))', aspectRatio: '1/1', maxWidth: 680 }}>
            <Board game={currentBoardState} canInteract={false} onMove={() => {}} showCoordinates={false} highlightLastMove />
          </div>
        </div>

        <div className="card" style={{ padding: 14, marginTop: 14 }}>
          <div className="row" style={{ marginBottom: 10 }}>
            <button className="btn icon" title="Start" onClick={goToStart} disabled={currentMoveIndex === -1}>
              <Icon name="skip-b" size={14} />
            </button>

            <button className="btn icon" title="Previous move" onClick={() => { pause(); goToPrevious(); }} disabled={currentMoveIndex === -1}>
              <Icon name="chev-r" size={14} style={{ transform: 'rotate(180deg)' }} />
            </button>

            {isPlaying ? (
              <button className="btn icon primary" title="Pause" onClick={pause}>
                <Icon name="pause" size={14} />
              </button>
            ) : (
              <button className="btn icon primary" title="Play" onClick={play} disabled={currentMoveIndex >= totalMoves - 1}>
                <Icon name="play" size={14} />
              </button>
            )}

            <button className="btn icon" title="Next move" onClick={() => { pause(); goToNext(); }} disabled={currentMoveIndex >= totalMoves - 1}>
              <Icon name="chev-r" size={14} />
            </button>

            <button className="btn icon" title="End" onClick={goToEnd} disabled={currentMoveIndex >= totalMoves - 1}>
              <Icon name="skip-f" size={14} />
            </button>

            <div className="spacer" />

            <span className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)', userSelect: 'none' }}>
              Move <b style={{ color: 'var(--text)' }}>{Math.max(0, sliderValue)}</b> / {totalMoves}
            </span>

            <div className="spacer" />

            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                className="btn sm"
                style={playbackSpeed === opt.ms ? { background: 'var(--card-hi)' } : undefined}
                onClick={() => setPlaybackSpeed(opt.ms)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <input
            type="range"
            min={0}
            max={totalMoves}
            value={sliderValue}
            onChange={(e) => { pause(); goToMove(Number(e.target.value) - 1); }}
            style={{ width: '100%', accentColor: 'var(--blue)' }}
          />
        </div>
      </div>

      {/* RIGHT — Move list */}
      <div className="card game-panel-right" style={{ padding: 14, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div className="t-tag" style={{ marginBottom: 10 }}>Moves</div>
        <div
          ref={moveListRef}
          style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', rowGap: 3, fontSize: 12, fontFamily: 'var(--font-mono)', overflow: 'auto', minHeight: 0 }}
        >
          {movePairs.map((pair, pairIdx) => {
            const xMoveIdx = pair.xMove ? moves.findIndex((m) => m === pair.xMove) : -1;
            const oMoveIdx = pair.oMove ? moves.findIndex((m) => m === pair.oMove) : -1;
            const xActive = xMoveIdx === currentMoveIndex;
            const oActive = oMoveIdx === currentMoveIndex;

            return (
              <React.Fragment key={pairIdx}>
                <div style={{ color: 'var(--text-3)', padding: '4px 8px 4px 0' }}>{pair.n}.</div>

                <div
                  ref={xActive ? activeMoveRef : undefined}
                  style={{ color: 'var(--blue)', padding: '4px 8px', borderRadius: 4, background: xActive ? 'var(--card-hi)' : 'transparent', cursor: pair.xMove ? 'pointer' : 'default' }}
                  onClick={() => { if (xMoveIdx !== -1) { pause(); goToMove(xMoveIdx); } }}
                >
                  {pair.xMove ? moveLabel(pair.xMove) : '—'}
                </div>

                <div
                  ref={oActive ? activeMoveRef : undefined}
                  style={{ color: 'var(--red)', padding: '4px 8px', borderRadius: 4, background: oActive ? 'var(--card-hi)' : 'transparent', cursor: pair.oMove ? 'pointer' : 'default' }}
                  onClick={() => { if (oMoveIdx !== -1) { pause(); goToMove(oMoveIdx); } }}
                >
                  {pair.oMove ? moveLabel(pair.oMove) : '—'}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
