// Ported from apps/desktop/src/pages/ReplayPage.tsx.
// Desktop received `matchId`/`matchMeta` as props from its SPA router; here
// `matchId` comes from the dynamic route param and `matchMeta` is fetched
// via supabaseService.matches.getMatch before handing both to useReplay
// (same hook signature as desktop). blueColor/redColor props are dropped in
// favor of the var(--blue)/var(--red) tokens Board/Mark already default to.
'use client';

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Trans, useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { Board } from '@/components/game/Board';
import { ReplayStatus } from '@/components/replay/ReplayStatus';
import { useReplay } from '@/hooks/useReplay';
import { supabaseService } from '@/services/supabase.service';
import { useFormat } from '@/hooks/useFormat';
import { useBotName } from '@/hooks/useBotName';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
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

/** No such row, and an id that is not a UUID. */
const NOT_FOUND_CODES = ['PGRST116', '22P02'];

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
  const { t } = useTranslation();
  const format = useFormat();
  const playerName = useBotName();
  const router = useRouter();
  const params = useParams<{ matchId: string }>();
  const matchId = params.matchId;

  const [matchMeta, setMatchMeta] = React.useState<RemoteMatch | null>(null);
  const [metaError, setMetaError] = React.useState<{ key: ErrorKey; notFound: boolean } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setMatchMeta(null);
    setMetaError(null);
    supabaseService.matches
      .getMatch(matchId)
      .then((m) => { if (!cancelled) setMatchMeta(m); })
      .catch((err: unknown) => {
        if (cancelled) return;
        const code = err !== null && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : undefined;
        setMetaError({ key: errorKeyOf(err), notFound: code !== undefined && NOT_FOUND_CODES.includes(code) });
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
  const activeMoveRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    activeMoveRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [currentMoveIndex]);

  const currentMove = currentMoveIndex >= 0 ? moves[currentMoveIndex] : null;
  const movePairs = buildMovePairs(moves);

  if (metaError) {
    return <ReplayStatus isError message={metaError.notFound ? t('replays.notFound') : t('replays.errorLoadingReplay', { reason: t(metaError.key) })} />;
  }
  if (error) return <ReplayStatus isError message={t('replays.errorLoadingReplay', { reason: t(error) })} />;
  if (!matchMeta || isLoading || !currentBoardState) return <ReplayStatus message={t('replays.loadingReplay')} />;
  if (moves.length === 0) return <ReplayStatus message={t('replays.noMoves')} />;

  const totalMoves = moves.length;
  const sliderValue = currentMoveIndex + 1;
  const title = t('game.versus', { x: playerName(matchMeta.playerXName), o: playerName(matchMeta.playerOName) });
  const dateLabel = format.date(matchMeta.endedAt);
  const durationLabel = formatDuration(matchMeta.durationSeconds);

  return (
    <div className="fade-in game-grid replay-view" style={{ gap: 14, padding: 14 }}>
      {/* LEFT PANEL */}
      <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        <div className="card" style={{ padding: 14 }}>
          <div className="row" style={{ marginBottom: 8 }}>
            <button className="btn sm ghost" aria-label={t('replays.back')} onClick={() => router.push('/replays')}>
              <Icon name="arrow-l" size={13} />
            </button>
            <span className="chip blue">{t('replay.badge')}</span>
          </div>
          <h1 className="t-h3">{title}</h1>
          <div className="t-cap" style={{ marginTop: 2 }}>
            {t(matchMeta.mode === 'online' ? 'game.modeOnline' : 'game.modeLocal').toLocaleUpperCase(format.lang)} · {dateLabel} · {durationLabel}
          </div>
        </div>

        <div className="card" style={{ padding: 14 }}>
          <div className="t-tag" style={{ marginBottom: 10 }}>{t('replay.currentMove')}</div>
          {currentMove ? (
            <>
              <div className="row" style={{ marginBottom: 8, gap: 8, fontSize: 12 }}>
                <span className="muted">{t('replay.turn')}</span>
                <div className="spacer" />
                <b>{currentMove.n}</b>
              </div>
              <div className="row" style={{ marginBottom: 8, gap: 8, fontSize: 12 }}>
                <span className="muted">{t('replay.player')}</span>
                <div className="spacer" />
                <span className="chip" style={{ background: currentMove.by === 'X' ? 'var(--blue-fill)' : 'var(--red-fill)', color: '#fff' }}>
                  {playerName(currentMove.by === 'X' ? matchMeta.playerXName : matchMeta.playerOName)}
                </span>
              </div>
              <div className="row" style={{ gap: 8, fontSize: 12 }}>
                <span className="muted">{t('replay.position')}</span>
                <div className="spacer" />
                <code style={{ background: 'var(--surface)', borderRadius: 4, padding: '2px 6px', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                  {moveLabel(currentMove)}
                </code>
              </div>
            </>
          ) : (
            <div className="t-cap" style={{ color: 'var(--text-3)' }}>{t('replay.initial')}</div>
          )}
        </div>
      </div>

      {/* CENTER — Board + transport controls */}
      <div className="replay-board" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
        <div style={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 0 }}>
          <div className="board-box">
            <Board game={currentBoardState} canInteract={false} onMove={() => {}} showCoordinates={false} highlightLastMove />
          </div>
        </div>

        <div className="card" style={{ padding: 14, marginTop: 14 }}>
          <div className="row wrap" style={{ marginBottom: 10 }}>
            <button className="btn icon" title={t('replay.start')} onClick={goToStart} disabled={currentMoveIndex === -1}>
              <Icon name="skip-b" size={14} />
            </button>

            <button className="btn icon" title={t('replay.previous')} onClick={() => { pause(); goToPrevious(); }} disabled={currentMoveIndex === -1}>
              <Icon name="chev-r" size={14} style={{ transform: 'rotate(180deg)' }} />
            </button>

            {isPlaying ? (
              <button className="btn icon primary" title={t('replay.pause')} onClick={pause}>
                <Icon name="pause" size={14} />
              </button>
            ) : (
              <button className="btn icon primary" title={t('replay.play')} onClick={play} disabled={currentMoveIndex >= totalMoves - 1}>
                <Icon name="play" size={14} />
              </button>
            )}

            <button className="btn icon" title={t('replay.next')} onClick={() => { pause(); goToNext(); }} disabled={currentMoveIndex >= totalMoves - 1}>
              <Icon name="chev-r" size={14} />
            </button>

            <button className="btn icon" title={t('replay.end')} onClick={goToEnd} disabled={currentMoveIndex >= totalMoves - 1}>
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
                className="btn sm"
                aria-pressed={playbackSpeed === opt.ms}
                style={playbackSpeed === opt.ms ? { background: 'var(--card-hi)' } : undefined}
                onClick={() => setPlaybackSpeed(opt.ms)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <input
            type="range"
            aria-label={t('replays.position')}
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
        <div className="t-tag" style={{ marginBottom: 10 }}>{t('play.tabs.moves')}</div>
        <div
          ref={moveListRef}
          style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', rowGap: 3, fontSize: 12, fontFamily: 'var(--font-mono)', overflow: 'auto', minHeight: 0 }}
        >
          {movePairs.map((pair, pairIdx) => {
            const xMoveIdx = pair.xMove ? moves.findIndex((m) => m === pair.xMove) : -1;
            const oMoveIdx = pair.oMove ? moves.findIndex((m) => m === pair.oMove) : -1;
            const xActive = xMoveIdx !== -1 && xMoveIdx === currentMoveIndex;
            const oActive = oMoveIdx !== -1 && oMoveIdx === currentMoveIndex;

            return (
              <React.Fragment key={pairIdx}>
                <div style={{ color: 'var(--text-3)', padding: '4px 8px 4px 0' }}>{pair.n}.</div>

                {pair.xMove ? (
                  <button
                    type="button"
                    ref={xActive ? activeMoveRef : undefined}
                    className={`replay-move${xActive ? ' active' : ''}`}
                    aria-current={xActive}
                    style={{ color: 'var(--blue-text)' }}
                    onClick={() => { pause(); goToMove(xMoveIdx); }}
                  >
                    {moveLabel(pair.xMove)}
                  </button>
                ) : <span style={{ padding: '4px 8px' }}>—</span>}

                {pair.oMove ? (
                  <button
                    type="button"
                    ref={oActive ? activeMoveRef : undefined}
                    className={`replay-move${oActive ? ' active' : ''}`}
                    aria-current={oActive}
                    style={{ color: 'var(--red-text)' }}
                    onClick={() => { pause(); goToMove(oMoveIdx); }}
                  >
                    {moveLabel(pair.oMove)}
                  </button>
                ) : <span style={{ padding: '4px 8px' }}>—</span>}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
