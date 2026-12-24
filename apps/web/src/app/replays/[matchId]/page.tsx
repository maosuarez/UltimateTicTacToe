'use client';

// Desktop gets the match from the screen that opened the replay; here only its
// id comes in the address, so the match is read first.

import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Board } from '@/components/game/Board';
import { ReplayInfoPanel } from '@/components/replay/ReplayInfoPanel';
import { ReplayMoveList } from '@/components/replay/ReplayMoveList';
import { ReplayStatus } from '@/components/replay/ReplayStatus';
import { ReplayTransport } from '@/components/replay/ReplayTransport';
import { useBotName } from '@/hooks/useBotName';
import { useLoad } from '@/hooks/useLoad';
import { useReplay } from '@/hooks/useReplay';
import { supabaseService } from '@/services/supabase.service';
import type { RemoteMatch } from '@/types/match.types';

/** No such row, and an id that is not a UUID. */
const NOT_FOUND_CODES = ['PGRST116', '22P02'];

/** Null when there is no such match. */
async function readMatch(id: string): Promise<{ match: RemoteMatch | null }> {
  try {
    return { match: await supabaseService.matches.getMatch(id) };
  } catch (err) {
    if (err !== null && typeof err === 'object' && 'code' in err && NOT_FOUND_CODES.includes(String(err.code))) return { match: null };
    throw err;
  }
}

export default function ReplayPage(): React.ReactElement {
  const { t } = useTranslation();
  const playerName = useBotName();
  const router = useRouter();
  const { matchId } = useParams<{ matchId: string }>();
  const found = useLoad(matchId, () => readMatch(matchId));
  const match = found.data?.match ?? null;
  const r = useReplay(matchId, match);
  const { moves, currentMoveIndex, currentBoardState } = r;

  if (found.data !== null && match === null) return <ReplayStatus isError message={t('replays.notFound')} />;
  const error = found.error ?? r.error;
  if (error) return <ReplayStatus isError message={t('replays.errorLoadingReplay', { reason: t(error) })} onRetry={found.error ? found.reload : r.retry} />;
  // The store still holds the previous match for one render after a change.
  if (!match || r.isLoading || !currentBoardState || r.matchId !== match.id) return <ReplayStatus message={t('replays.loadingReplay')} />;
  if (moves.length === 0) return <ReplayStatus message={t('replayPage.noMoves')} />;

  const currentMove = currentMoveIndex >= 0 ? moves[currentMoveIndex] : null;
  const jump = (index: number): void => { r.pause(); r.goToMove(index); };
  return (
    <div className="fade-in game-grid replay-view" style={{ gap: 14, padding: 14 }}>
      <div className="sr-only" role="status" data-testid="replay-announcer">
        {currentMove
          ? t('board.announce.move', { name: playerName(currentMove.by === 'X' ? match.playerXName : match.playerOName), board: currentMove.sb + 1, cell: currentMove.cell + 1 })
          : t('a11y.replay.initial')}
      </div>
      <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
        <ReplayInfoPanel match={match} currentMove={currentMove} totalMoves={moves.length} onBack={() => router.push('/history')} />
      </div>
      <div className="replay-board" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
        <div style={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 0 }}>
          <div className="board-box">
            <Board game={currentBoardState} canInteract={false} onMove={() => {}} finished={currentMoveIndex >= moves.length - 1} />
          </div>
        </div>
        <ReplayTransport
          currentMoveIndex={currentMoveIndex}
          totalMoves={moves.length}
          isPlaying={r.isPlaying}
          playbackSpeed={r.playbackSpeed}
          onGoToStart={r.goToStart}
          onPrevious={() => { r.pause(); r.goToPrevious(); }}
          onNext={() => { r.pause(); r.goToNext(); }}
          onGoToEnd={r.goToEnd}
          onPlay={r.play}
          onPause={r.pause}
          onSeek={jump}
          onSpeed={r.setPlaybackSpeed}
        />
      </div>
      <ReplayMoveList moves={moves} currentMoveIndex={currentMoveIndex} onSelect={jump} />
    </div>
  );
}
