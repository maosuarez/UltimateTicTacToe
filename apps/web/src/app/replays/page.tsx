// Ported from apps/desktop/src/pages/ReplaysPage.tsx.
// navigate('replay') + onSelectReplay(match) callback-nav replaced with
// router.push(`/replays/${match.id}`). The thumbnail is the match's final
// macroboard (ReplayThumbnail).
'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Icon, EmptyState, LoadFailed } from '@/components/ui';
import { useReplays } from '@/hooks/useReplays';
import { useAuthSession } from '@/hooks/useAuthSession';
import { usePlayNow } from '@/hooks/usePlayNow';
import { ReplayCard } from '@/components/replay/ReplayCard';

export default function ReplaysPage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const playNow = usePlayNow();
  const { replays, loading, error, refresh } = useReplays();
  const { session, configured } = useAuthSession();
  const userId = session?.userId ?? '';

  if (configured && !session) {
    return (
      <main className="page">
        <h1 className="t-h1">{t('replays.title')}</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>{t('replays.signInToSee')}</p>
        <Link href="/account" className="btn primary">{t('auth.signIn')}</Link>
      </main>
    );
  }

  const hasList = replays.length > 0;
  // Saved replays and history read the same remote matches here, so with none saved there is nothing in History to open.
  const actions = [{ label: t('empty.replays.play'), onClick: playNow, primary: true }];

  return (
    <div className="fade-in page-pad" style={{ maxWidth: 900, margin: '0 auto' }}>
      <div className="row" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <h1 className="t-h1" style={{ marginBottom: 6 }}>{t('replays.title')}</h1>
          <div className="row" style={{ gap: 8 }}>
            <span className="chip"><Icon name="history" size={11} /> {t('replays.saved', { count: replays.length })}</span>
          </div>
        </div>
        <div className="spacer" />
      </div>

      {error && <LoadFailed error={error} onRetry={refresh} compact={hasList} />}
      {loading && !hasList && <div className="t-cap" role="status" style={{ textAlign: 'center', padding: 32 }}>{t('replays.loading')}</div>}
      {!loading && !error && !hasList && (
        <EmptyState kind="replays" title={t('empty.replays.title')} body={t('empty.replays.body')} actions={actions} testId="empty-replays" />
      )}
      {hasList && (
        <div className="replay-cards">
          {replays.map((r) => (
            <ReplayCard key={r.id} match={r} userId={userId} onView={(match) => router.push(`/replays/${match.id}`)} />
          ))}
        </div>
      )}
    </div>
  );
}
