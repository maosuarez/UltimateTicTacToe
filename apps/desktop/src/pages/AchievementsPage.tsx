import React from 'react';
import { useTranslation } from 'react-i18next';
import { achievementProgress, orderAchievements } from '@ultimate-tricki/game-core';
import type { ScreenName } from '@ultimate-tricki/types';
import { useUserStore } from '@/stores/userStore';
import { supabaseService } from '@/services/supabase.service';
import { AchievementCard } from '@/components/profile/AchievementCard';
import { LoadFailed, PageHeader, ProgressBar } from '../components/ui';
import { useAchievements } from '@/hooks/useAchievements';
import { useFormat } from '@/hooks/useFormat';
import { useLoad } from '@/hooks/useLoad';

/** The medals of the account, the earned ones first. */
export function ViewAchievements({ navigate }: { navigate: (screen: ScreenName) => void }): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { achievements, unlocked, total, progress, loading, error, retry } = useAchievements();
  const userId = useUserStore((s) => (s.isGuest ? null : s.session?.userId ?? null));
  const rating = useUserStore((s) => s.profile?.rating ?? null);
  // Only for the bars of what is still locked: without it they are not drawn.
  const { data: stats } = useLoad(userId, async () => supabaseService.stats.getUserStats(userId ?? ''));

  return (
    <div className="fade-in page">
      <div className="page-body">
        <PageHeader title={t('achievements.title')} subtitle={t('achievements.unlockedCount', { unlocked, total })} onBack={() => navigate('home')} />
        {loading && <div className="t-cap page-loading">{t('achievements.loading')}</div>}
        {error && !loading && <LoadFailed error={error} onRetry={retry} />}
        {!loading && !error && (
          <>
            <div className="card medal-total">
              <div className="row"><span className="muted">{t('achievements.totalProgress')}</span><div className="spacer" /><span className="t-mono">{format.percent(progress / 100)}</span></div>
              <ProgressBar value={progress} color="var(--green)" label={t('achievements.totalProgress')} />
            </div>
            <ul className="medal-grid" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {orderAchievements(achievements, () => 0).map((a) => <AchievementCard key={a.id} item={a} progress={achievementProgress(a.id, stats, rating)} />)}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
