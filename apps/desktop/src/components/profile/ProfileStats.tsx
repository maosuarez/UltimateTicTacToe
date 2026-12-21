import React from 'react';
import { useTranslation } from 'react-i18next';
import { Stat, LoadFailed } from '../ui';
import { useFormat } from '@/hooks/useFormat';
import type { UserProfile, UserStats } from '@/types/user.types';
import type { ErrorKey } from '@/utils/errorMessage';

interface ProfileStatsProps {
  profile: UserProfile;
  stats: UserStats | null;
  statsError: ErrorKey | null;
  onRetryStats: () => void;
  blueColor: string;
}

/** Profile stat tiles. Missing stats show as failed with Retry, never as zeros. */
export function ProfileStats({ profile, stats, statsError, onRetryStats, blueColor: _blueColor }: ProfileStatsProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const failed = stats === null && statsError !== null;
  const winrate = stats && stats.totalMatches > 0 ? Math.round((stats.wins / stats.totalMatches) * 100) : 0;

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        <Stat label="ELO" value={format.number(profile.rating)} sub={t('home.stats.currentRating')} accent="var(--blue-text)" />
        <Stat label={t('profile.matches')} value={stats ? format.number(stats.totalMatches) : '—'} sub={t('profile.total')} />
        <Stat
          label={t('profile.winrate')}
          value={stats ? format.percent(winrate / 100) : '—'}
          sub={stats ? t('profile.record', { wins: stats.wins, losses: stats.losses, draws: stats.draws }) : t('profile.recordNone')}
          accent="var(--green-text)"
        />
        <Stat label={t('profile.streak')} value={stats ? String(stats.winStreak) : '—'} sub={t('profile.current')} accent="var(--amber-text)" />
      </div>
      {failed && <LoadFailed error={statsError} onRetry={onRetryStats} compact />}
    </>
  );
}
