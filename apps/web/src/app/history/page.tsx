// Ported from apps/desktop/src/pages/HistoryPage.tsx.
// navigate('replay') / onSelectReplay(match) callback-nav replaced with
// router.push(`/replays/${match.id}`). RemoteMatch here is web's trimmed
// mirror (no `ai` mode, no elo rating fields) — those branches are dropped.
'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Icon, AccountAvatar, EmptyState, LoadFailed } from '@/components/ui';
import { usePlayNow } from '@/hooks/usePlayNow';
import { useMatchHistory } from '@/hooks/useMatchHistory';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useFormat } from '@/hooks/useFormat';
import { useBotName } from '@/hooks/useBotName';
import type { RemoteMatch } from '@/types/match.types';
import type { TFunction } from 'i18next';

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

const RESULT_KEY: Record<LocalResult, string> = {
  win: 'game.victory',
  loss: 'game.defeat',
  draw: 'game.draw',
};

const MODE_KEY: Record<RemoteMatch['mode'], string> = {
  online: 'game.modeOnline',
  local: 'game.modeLocal',
};

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function dateGroup(iso: string, t: TFunction, longDate: (iso: string) => string): string {
  const date = new Date(iso);
  const today = new Date();
  const diff = today.setHours(0, 0, 0, 0) - date.setHours(0, 0, 0, 0);
  const days = Math.floor(diff / 86_400_000);
  if (days === 0) return t('history.groups.today');
  if (days === 1) return t('history.groups.yesterday');
  if (days < 7) return t('history.groups.thisWeek');
  return longDate(iso);
}

interface MatchRowProps {
  match: RemoteMatch;
  userId: string;
  onReplay: () => void;
}

function MatchRow({ match, userId, onReplay }: MatchRowProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const playerName = useBotName();
  const opponentName = playerName(match.playerXId === userId ? match.playerOName : match.playerXName);
  const localResult = toLocalResult(match.result, userId, match);

  return (
    <div
      className="history-row"
      style={{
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
            localResult === 'win' ? 'var(--green)' : localResult === 'loss' ? 'var(--danger)' : 'var(--text-3)',
          borderRadius: 2,
        }}
      />

      <AccountAvatar name={opponentName} userId={match.playerXId === userId ? match.playerOId : match.playerXId} size={26} />

      <div style={{ minWidth: 0 }}>
        <div className="ellipsis" style={{ fontWeight: 600 }}>{t('replays.vs', { name: opponentName })}</div>
        <div className="t-cap t-mono">{format.date(match.endedAt)}</div>
      </div>

      <span className={RESULT_CHIP[localResult]}>{t(RESULT_KEY[localResult])}</span>

      <div className="t-cap t-mono row-sub">{t(MODE_KEY[match.mode])}</div>

      <div className="t-cap t-mono row-sub">{formatDuration(match.durationSeconds)}</div>

      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
        <button className="btn sm ghost" aria-label={t('history.viewReplayVs', { name: opponentName })} onClick={onReplay}>
          <Icon name="replay" size={13} />
        </button>
      </div>
    </div>
  );
}

export default function HistoryPage(): React.ReactElement {
  const router = useRouter();
  const { matches, loading, error, refresh } = useMatchHistory();
  const playNow = usePlayNow();
  const { t } = useTranslation();
  const format = useFormat();
  const { session, configured } = useAuthSession();
  const userId = session?.userId ?? '';

  const grouped: Array<{ label: string; match: RemoteMatch }> = matches.map((m) => ({
    label: dateGroup(m.endedAt, t, (iso) => format.date(iso, 'long')),
    match: m,
  }));

  if (configured && !session) {
    return (
      <main className="page">
        <h1 className="t-h1">{t('nav.history')}</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>{t('history.signInToSee')}</p>
        <Link href="/account" className="btn primary">{t('auth.signIn')}</Link>
      </main>
    );
  }

  return (
    <div className="fade-in page-pad" style={{ maxWidth: 900, margin: '0 auto' }}>
      <div className="row" style={{ marginBottom: 16, alignItems: 'flex-start' }}>
        <div>
          <h1 className="t-h1">{t('nav.history')}</h1>
          <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
            {loading ? t('history.loadingMatches') : t('history.count', { count: matches.length })}
          </div>
        </div>
        <div className="spacer" />
      </div>

      {error && <LoadFailed error={error} onRetry={refresh} compact={matches.length > 0} />}

      {loading && matches.length === 0 && (
        <div className="t-cap" role="status" style={{ textAlign: 'center', padding: 48 }}>
          {t('history.loading')}
        </div>
      )}

      {!loading && !error && matches.length === 0 && (
        <EmptyState kind="replays" title={t('empty.history.title')} body={t('empty.history.body')} testId="empty-history"
          actions={[{ label: t('empty.history.play'), onClick: playNow, primary: true }]} />
      )}

      {matches.length > 0 && (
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
