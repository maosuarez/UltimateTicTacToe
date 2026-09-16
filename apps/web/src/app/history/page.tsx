// Ported from apps/desktop/src/pages/HistoryPage.tsx.
// navigate('replay') / onSelectReplay(match) callback-nav replaced with
// router.push(`/replays/${match.id}`). RemoteMatch here is web's trimmed
// mirror (no `ai` mode, no elo rating fields) — those branches are dropped.
'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon, Avatar } from '@/components/ui';
import { useMatchHistory } from '@/hooks/useMatchHistory';
import { useAuthSession } from '@/hooks/useAuthSession';
import type { RemoteMatch } from '@/types/match.types';

type LocalResult = 'win' | 'loss' | 'draw';

function toLocalResult(result: RemoteMatch['result'], userId: string, match: RemoteMatch): LocalResult {
  if (result === 'draw') return 'draw';
  const userIsX = match.playerXId === userId;
  if (result === 'x_wins') return userIsX ? 'win' : 'loss';
  return userIsX ? 'loss' : 'win';
}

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

const MODE_LABEL: Record<RemoteMatch['mode'], string> = {
  online: 'Online',
  local: 'Local',
};

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDateGroup(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const diff = today.setHours(0, 0, 0, 0) - date.setHours(0, 0, 0, 0);
  const days = Math.floor(diff / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return 'this week';
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

interface MatchRowProps {
  match: RemoteMatch;
  userId: string;
  onReplay: () => void;
}

function MatchRow({ match, userId, onReplay }: MatchRowProps): React.ReactElement {
  const opponentName = match.playerXId === userId ? match.playerOName : match.playerXName;
  const localResult = toLocalResult(match.result, userId, match);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '8px 32px 1fr 120px 100px 80px 40px',
        gap: 12,
        padding: '11px 14px 11px 0',
        alignItems: 'center',
        borderBottom: '1px solid var(--border)',
        fontSize: 13,
      }}
    >
      <div
        style={{
          width: 4,
          height: 28,
          marginLeft: 14,
          background:
            localResult === 'win' ? 'var(--green)' : localResult === 'loss' ? 'var(--red)' : 'var(--text-3)',
          borderRadius: 2,
        }}
      />

      <Avatar name={opponentName} size={26} />

      <div>
        <div style={{ fontWeight: 600 }}>vs {opponentName}</div>
        <div className="t-cap t-mono">{formatDate(match.endedAt)}</div>
      </div>

      <span className={RESULT_CHIP[localResult]}>{RESULT_LABEL[localResult]}</span>

      <div className="t-cap t-mono">{MODE_LABEL[match.mode]}</div>

      <div className="t-cap t-mono">{formatDuration(match.durationSeconds)}</div>

      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
        <button className="btn sm ghost" onClick={onReplay}>
          <Icon name="replay" size={13} />
        </button>
      </div>
    </div>
  );
}

export default function HistoryPage(): React.ReactElement {
  const router = useRouter();
  const { matches, loading, error } = useMatchHistory();
  const { session, configured } = useAuthSession();
  const userId = session?.userId ?? '';

  const grouped: Array<{ label: string; match: RemoteMatch }> = matches.map((m) => ({
    label: formatDateGroup(m.endedAt),
    match: m,
  }));

  if (configured && !session) {
    return (
      <main className="page">
        <h1 className="t-h1">History</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>Sign in to see your match history.</p>
        <Link href="/account" className="btn primary" style={{ textDecoration: 'none' }}>Sign in</Link>
      </main>
    );
  }

  return (
    <div className="fade-in" style={{ padding: 28, maxWidth: 900, margin: '0 auto' }}>
      <div className="row" style={{ marginBottom: 16, alignItems: 'flex-start' }}>
        <div>
          <div className="t-h1">History</div>
          <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
            {loading
              ? 'Loading matches…'
              : `${matches.length} match${matches.length !== 1 ? 'es' : ''}`}
          </div>
        </div>
        <div className="spacer" />
      </div>

      {loading && (
        <div className="t-cap" style={{ textAlign: 'center', padding: 48 }}>
          Loading history…
        </div>
      )}

      {error && !loading && (
        <div className="t-cap" style={{ textAlign: 'center', padding: 48, color: 'var(--red)' }}>
          Error loading history: {error}
        </div>
      )}

      {!loading && !error && matches.length === 0 && (
        <div style={{ textAlign: 'center', color: 'var(--text-3)', padding: '64px 0', fontSize: 13 }}>
          <Icon name="history" size={32} style={{ marginBottom: 12, opacity: 0.3 }} />
          <div style={{ fontWeight: 600, marginBottom: 4 }}>No saved matches</div>
          <div>Play your first match to see it recorded here.</div>
        </div>
      )}

      {!loading && !error && matches.length > 0 && (
        <div className="card" style={{ overflow: 'hidden' }}>
          {grouped.map((item, i) => {
            const isNewGroup = i === 0 || grouped[i - 1].label !== item.label;
            return (
              <React.Fragment key={item.match.id}>
                {isNewGroup && (
                  <div style={{ padding: '8px 16px', background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                    <span className="t-tag">{item.label}</span>
                  </div>
                )}
                <MatchRow
                  match={item.match}
                  userId={userId}
                  onReplay={() => router.push(`/replays/${item.match.id}`)}
                />
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
