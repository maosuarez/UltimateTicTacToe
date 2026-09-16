// Ported from apps/desktop/src/pages/ReplaysPage.tsx.
// navigate('replay') + onSelectReplay(match) callback-nav replaced with
// router.push(`/replays/${match.id}`). No `ai` mode in web's RemoteMatch,
// so the AI-specific thumbnail branch is dropped.
'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/ui';
import { useReplays } from '@/hooks/useReplays';
import { useAuthSession } from '@/hooks/useAuthSession';
import type { RemoteMatch } from '@/types/match.types';

type LocalResult = 'win' | 'loss' | 'draw';

const RESULT_CHIP: Record<LocalResult, string> = {
  win: 'chip green',
  loss: 'chip red',
  draw: 'chip',
};

const RESULT_LABEL: Record<LocalResult, string> = {
  win: 'Victory',
  loss: 'Defeat',
  draw: 'Draw',
};

function toLocalResult(result: RemoteMatch['result'], userId: string, match: RemoteMatch): LocalResult {
  if (result === 'draw') return 'draw';
  const userIsX = match.playerXId === userId;
  if (result === 'x_wins') return userIsX ? 'win' : 'loss';
  return userIsX ? 'loss' : 'win';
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
}

function ReplayCard({ match, userId, onView }: ReplayCardProps): React.ReactElement {
  const opponentName = match.playerXId === userId ? match.playerOName : match.playerXName;
  const localResult = toLocalResult(match.result, userId, match);
  const title = `vs ${opponentName}`;

  return (
    <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <div
          style={{
            width: 60,
            height: 60,
            borderRadius: 8,
            flexShrink: 0,
            background: 'linear-gradient(140deg, #1D4ED8, #7C3AED)',
            display: 'grid',
            placeItems: 'center',
            border: '1px solid var(--border)',
          }}
        >
          <span style={{ fontSize: 10, color: 'rgba(255,255,255,.5)', fontFamily: 'monospace', letterSpacing: 1 }}>
            9×9
          </span>
        </div>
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

      <div className="row" style={{ gap: 14, color: 'var(--text-3)' }}>
        <span className="t-cap t-mono"><Icon name="clock" size={11} /> {formatDuration(match.durationSeconds)}</span>
        <span className="t-cap">{formatDate(match.endedAt)}</span>
      </div>

      <div className="row" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
        <button className="btn primary sm" style={{ flex: 1 }} onClick={() => onView(match)}>
          <Icon name="play" size={13} /> View Replay
        </button>
      </div>
    </div>
  );
}

export default function ReplaysPage(): React.ReactElement {
  const router = useRouter();
  const { replays, loading, error } = useReplays();
  const { session, configured } = useAuthSession();
  const userId = session?.userId ?? '';

  if (configured && !session) {
    return (
      <main className="page">
        <h1 className="t-h1">Saved Replays</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>Sign in to see your saved replays.</p>
        <Link href="/account" className="btn primary" style={{ textDecoration: 'none' }}>Sign in</Link>
      </main>
    );
  }

  return (
    <div className="fade-in" style={{ padding: 28, maxWidth: 900, margin: '0 auto' }}>
      <div className="row" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <div className="t-h1" style={{ marginBottom: 6 }}>Saved Replays</div>
          <div className="row" style={{ gap: 8 }}>
            <span className="chip"><Icon name="history" size={11} /> {replays.length} saved</span>
          </div>
        </div>
        <div className="spacer" />
      </div>

      {loading && <div className="t-cap" style={{ textAlign: 'center', padding: 32 }}>Loading…</div>}
      {error && !loading && (
        <div className="t-cap" style={{ textAlign: 'center', padding: 32, color: 'var(--red)' }}>
          Error loading replays: {error}
        </div>
      )}

      {!loading && !error && (
        <>
          {replays.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-3)', padding: '32px 0', fontSize: 13 }}>
              No saved replays yet
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
              {replays.map((r) => (
                <ReplayCard key={r.id} match={r} userId={userId} onView={(match) => router.push(`/replays/${match.id}`)} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
