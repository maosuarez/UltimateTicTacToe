import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, LoadFailed, EmptyState } from '../components/ui';
import type { ScreenName } from '@ultimate-tricki/types';
import { useReplays } from '@/hooks/useReplays';
import type { RemoteMatch, MatchResult } from '@/types/match.types';
import { useUserStore } from '@/stores/userStore';
import { ReplayThumbnail } from '@/components/replay/ReplayThumbnail';

interface ViewReplaysProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  onSelectReplay: (match: RemoteMatch) => void;
}

type LocalResult = 'win' | 'loss' | 'draw';

const RESULT_CHIP: Record<LocalResult, string> = {
  win:  'chip green',
  loss: 'chip red',
  draw: 'chip',
};

const RESULT_LABEL: Record<LocalResult, string> = {
  win:  'Victory',
  loss: 'Defeat',
  draw: 'Draw',
};

function toLocalResult(result: MatchResult, userId: string, match: RemoteMatch): LocalResult {
  if (result === 'draw') return 'draw';
  const userIsX = match.playerXId === userId;
  if (result === 'x_wins') return userIsX ? 'win' : 'loss';
  if (result === 'o_wins') return userIsX ? 'loss' : 'win';
  return 'draw';
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

interface ReplayCardProps {
  match: RemoteMatch;
  userId: string;
  onView: (match: RemoteMatch) => void;
  blueColor: string;
  redColor: string;
}

function ReplayCard({ match, userId, onView, blueColor, redColor }: ReplayCardProps): React.ReactElement {
  const opponentName = match.playerXId === userId ? match.playerOName : match.playerXName;
  const localResult = toLocalResult(match.result, userId, match);
  const title = `vs ${opponentName}`;

  return (
    <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Thumbnail + title */}
      <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <ReplayThumbnail matchId={match.id} blueColor={blueColor} redColor={redColor} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className={RESULT_CHIP[localResult]} style={{ fontSize: 11 }}>
              {RESULT_LABEL[localResult]}
            </span>
            <span className="chip" style={{ fontSize: 11 }}>vs {opponentName}</span>
          </div>
        </div>
      </div>

      {/* Meta */}
      <div className="row" style={{ gap: 14, color: 'var(--text-3)' }}>
        <span className="t-cap t-mono"><Icon name="clock" size={11}/> {formatDuration(match.durationSeconds)}</span>
        <span className="t-cap t-mono">{match.totalMoves} moves</span>
        <span className="t-cap">{formatDate(match.endedAt)}</span>
      </div>

      {/* Actions */}
      <div className="row" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
        <button className="btn primary sm" style={{ flex: 1 }} onClick={() => onView(match)}>
          <Icon name="play" size={13}/> View Replay
        </button>
      </div>
    </div>
  );
}

export function ViewReplays({ navigate, blueColor, redColor, onSelectReplay }: ViewReplaysProps): React.ReactElement {
  const { t } = useTranslation();
  const { replays, loading, error, refresh } = useReplays();
  const session = useUserStore((s) => s.session);
  const userId = session?.userId ?? '';

  return (
    <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%' }}>
      {/* Header */}
      <div className="row" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <button className="btn ghost sm" onClick={() => navigate('home')} style={{ marginBottom: 10 }}>
            <Icon name="arrow-l" size={14}/> Home
          </button>
          <h1 className="t-h1" style={{ marginBottom: 6 }}>Saved Replays</h1>
          <div className="row" style={{ gap: 8 }}>
            <span className="chip"><Icon name="history" size={11}/> {replays.length} saved</span>
          </div>
        </div>
      </div>

      {error && <LoadFailed error={error} onRetry={refresh} compact={replays.length > 0} />}
      {loading && replays.length === 0 && (
        <div className="t-cap" role="status" style={{ textAlign: 'center', padding: 32 }}>Loading…</div>
      )}

      {!loading && !error && replays.length === 0 && (
        // Saved replays and History read the same remote matches: with none saved, History has nothing to open either.
        <EmptyState
          kind="replays"
          title={t('empty.replays.title')}
          body={t('empty.replays.body')}
          testId="empty-replays"
          actions={[{ label: t('empty.replays.play'), onClick: () => navigate('game'), primary: true }]}
        />
      )}

      {replays.length > 0 && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
            {replays.map(r => (
              <ReplayCard
                key={r.id}
                match={r}
                userId={userId}
                blueColor={blueColor}
                redColor={redColor}
                onView={onSelectReplay}
              />
            ))}
          </div>
          <div style={{ textAlign: 'center', color: 'var(--text-3)', padding: '24px 0', fontSize: 12 }}>
            No more saved replays
          </div>
        </>
      )}
    </div>
  );
}
