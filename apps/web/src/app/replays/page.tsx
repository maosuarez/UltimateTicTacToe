// Ported from apps/desktop/src/pages/ReplaysPage.tsx.
// navigate('replay') + onSelectReplay(match) callback-nav replaced with
// router.push(`/replays/${match.id}`). The thumbnail is the match's final
// macroboard (ReplayThumbnail).
'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Icon } from '@/components/ui';
import { useReplays } from '@/hooks/useReplays';
import { useAuthSession } from '@/hooks/useAuthSession';
import { ReplayThumbnail } from '@/components/replay/ReplayThumbnail';
import type { RemoteMatch } from '@/types/match.types';

type LocalResult = 'win' | 'loss' | 'draw';

const RESULT_CHIP: Record<LocalResult, string> = {
  win: 'chip green',
  loss: 'chip red',
  draw: 'chip',
};

function resultLabel(t: TFunction, result: LocalResult): string {
  if (result === 'win') return t('game.victory');
  if (result === 'loss') return t('game.defeat');
  return t('game.draw');
}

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
  const { t } = useTranslation();
  const opponentName = match.playerXId === userId ? match.playerOName : match.playerXName;
  const localResult = toLocalResult(match.result, userId, match);
  const title = t('replays.vs', { name: opponentName });

  return (
    <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <ReplayThumbnail matchId={match.id} blueColor="var(--blue)" redColor="var(--red)" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className={RESULT_CHIP[localResult]} style={{ fontSize: 11 }}>
              {resultLabel(t, localResult)}
            </span>
            <span className="chip" style={{ fontSize: 11 }}>{t('replays.vs', { name: opponentName })}</span>
          </div>
        </div>
      </div>

      <div className="row" style={{ gap: 14, color: 'var(--text-3)' }}>
        <span className="t-cap t-mono"><Icon name="clock" size={11} /> {formatDuration(match.durationSeconds)}</span>
        <span className="t-cap">{formatDate(match.endedAt)}</span>
      </div>

      <div className="row" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
        <button className="btn primary sm" style={{ flex: 1 }} onClick={() => onView(match)}>
          <Icon name="play" size={13} /> {t('replays.viewReplay')}
        </button>
      </div>
    </div>
  );
}

export default function ReplaysPage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { replays, loading, error } = useReplays();
  const { session, configured } = useAuthSession();
  const userId = session?.userId ?? '';

  if (configured && !session) {
    return (
      <main className="page">
        <h1 className="t-h1">{t('replays.title')}</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>{t('replays.signInToSee')}</p>
        <Link href="/account" className="btn primary" style={{ textDecoration: 'none' }}>{t('auth.signIn')}</Link>
      </main>
    );
  }

  return (
    <div className="fade-in" style={{ padding: 28, maxWidth: 900, margin: '0 auto' }}>
      <div className="row" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <div className="t-h1" style={{ marginBottom: 6 }}>{t('replays.title')}</div>
          <div className="row" style={{ gap: 8 }}>
            <span className="chip"><Icon name="history" size={11} /> {t('replays.saved', { count: replays.length })}</span>
          </div>
        </div>
        <div className="spacer" />
      </div>

      {loading && <div className="t-cap" style={{ textAlign: 'center', padding: 32 }}>{t('replays.loading')}</div>}
      {error && !loading && (
        <div className="t-cap" style={{ textAlign: 'center', padding: 32, color: 'var(--red)' }}>
          {t('replays.errorLoading', { error })}
        </div>
      )}

      {!loading && !error && (
        <>
          {replays.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-3)', padding: '32px 0', fontSize: 13 }}>
              {t('replays.noSavedReplays')}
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
