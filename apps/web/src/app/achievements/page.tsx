'use client';

// Same screen as apps/desktop/src/pages/AchievementsPage.tsx.
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { achievementProgress, orderAchievements } from '@ultimate-tricki/game-core';
import { supabaseService } from '@/services/supabase.service';
import { SignInPrompt } from '@/components/layout/SignInPrompt';
import { AchievementCard } from '@/components/profile/AchievementCard';
import { LoadFailed, PageHeader, ProgressBar } from '@/components/ui';
import { useAchievements } from '@/hooks/useAchievements';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useFormat } from '@/hooks/useFormat';
import { useLoad } from '@/hooks/useLoad';

/** The medals of the account, the earned ones first. */
export default function AchievementsPage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const format = useFormat();
  const { session, configured, isGuest } = useAuthSession();
  const { achievements, unlocked, total, progress, loading, error, retry } = useAchievements();
  const userId = isGuest ? null : session?.userId ?? null;
  // Only for the bars of what is still locked: without them they are not drawn.
  const { data: stats } = useLoad(userId && `stats-${userId}`, () => supabaseService.stats.getUserStats(userId ?? ''));
  const { data: profile } = useLoad(userId && `profile-${userId}`, () => supabaseService.profile.getProfile(userId ?? ''));

  if (configured && !session) return <SignInPrompt title={t('achievements.title')} body={t('achievements.signInToTrack')} />;

  return (
    <div className="fade-in page">
      <div className="page-body">
        <PageHeader title={t('achievements.title')} subtitle={t('achievements.unlockedCount', { unlocked, total })} onBack={() => router.push('/')} />
        {loading && <div className="t-cap page-loading" role="status">{t('achievements.loading')}</div>}
        {error && !loading && <LoadFailed error={error} onRetry={retry} />}
        {!loading && !error && (
          <>
            <div className="card medal-total">
              <div className="row"><span className="muted">{t('achievements.totalProgress')}</span><div className="spacer" /><span className="t-mono">{format.percent(progress / 100)}</span></div>
              <ProgressBar value={progress} color="var(--green)" label={t('achievements.totalProgress')} />
            </div>
            <ul className="medal-grid" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {orderAchievements(achievements, () => 0).map((a) => <AchievementCard key={a.id} item={a} progress={achievementProgress(a.id, stats, profile?.rating ?? null)} />)}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
