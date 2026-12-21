import React from 'react';
import { useTranslation } from 'react-i18next';
import { UltimateBoard } from '../components/game';
import type { ReplayRequest } from '../types/replay.types';
import { useReplay } from '@/hooks/useReplay';
import { usePlayerName } from '@/hooks/usePlayerName';
import { ReplayStatus } from '../components/replay/ReplayStatus';
import { ReplayInfoPanel } from '../components/replay/ReplayInfoPanel';
import { ReplayTransport } from '../components/replay/ReplayTransport';
import { ReplayMoveList } from '../components/replay/ReplayMoveList';

interface ViewReplayProps {
  blueColor: string;
  redColor: string;
  replay: ReplayRequest | null;
  onBack: () => void;
}

export function ViewReplay({ blueColor, redColor, replay, onBack }: ViewReplayProps): React.ReactElement {
  const r = useReplay(replay?.match.id ?? null, replay?.match ?? null, replay?.moves ?? null);
  const { t } = useTranslation();
  const playerName = usePlayerName();
  const matchMeta = replay?.match ?? null;
  const { moves, currentMoveIndex, currentBoardState } = r;
  const currentMove = currentMoveIndex >= 0 ? moves[currentMoveIndex] : null;

  if (!replay || !matchMeta) return <ReplayStatus message={t('replayPage.noMatch')} onBack={onBack} />;
  if (r.isLoading) {
    return (
      <div className="fade-in" style={{ padding: 28, height: '100%', display: 'grid', placeItems: 'center' }}>
        <div className="t-cap">{t('replays.loadingReplay')}</div>
      </div>
    );
  }
  if (r.error) return <ReplayStatus tone="error" message={t(r.error)} onBack={onBack} onRetry={r.retry} />;
  // The store still holds the previous match for one render after a change.
  if (!currentBoardState || r.matchId !== matchMeta.id) return <></>;
  if (moves.length === 0) return <ReplayStatus message={t('replayPage.noMoves')} onBack={onBack} />;

  const totalMoves = moves.length;
  const mover = currentMove?.by === 'X' ? matchMeta.playerXName : matchMeta.playerOName;

  return (
    <div className="fade-in game-grid" style={{ gap: 14, padding: 14, height: '100%', overflow: 'hidden' }}>
      <div className="sr-only" role="status" data-testid="replay-announcer">
        {currentMove
          ? t('board.announce.move', { name: playerName(mover), board: currentMove.sb + 1, cell: currentMove.cell + 1 })
          : t('a11y.replay.initial')}
      </div>
      <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        <ReplayInfoPanel match={matchMeta} replay={replay} currentMove={currentMove} totalMoves={totalMoves} onBack={onBack} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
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
        <ReplayTransport
          currentMoveIndex={currentMoveIndex}
          totalMoves={totalMoves}
          isPlaying={r.isPlaying}
          playbackSpeed={r.playbackSpeed}
          blueColor={blueColor}
          onGoToStart={r.goToStart}
          onPrevious={() => { r.pause(); r.goToPrevious(); }}
          onNext={() => { r.pause(); r.goToNext(); }}
          onGoToEnd={r.goToEnd}
          onPlay={r.play}
          onPause={r.pause}
          onSeek={(i) => { r.pause(); r.goToMove(i); }}
          onSpeed={r.setPlaybackSpeed}
        />
      </div>

      <ReplayMoveList moves={moves} currentMoveIndex={currentMoveIndex} onSelect={(i) => { r.pause(); r.goToMove(i); }} />
    </div>
  );
}
