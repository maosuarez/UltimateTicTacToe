import React from 'react';
import { useTranslation } from 'react-i18next';
import { Stat, LoadFailed } from '../ui';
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
  const failed = stats === null && statsError !== null;
  const winrate = stats && stats.totalMatches > 0 ? Math.round((stats.wins / stats.totalMatches) * 100) : 0;

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        <Stat label="ELO" value={String(profile.rating)} sub="current rating" accent="var(--blue-text)" />
        <Stat label={t('profile.matches')} value={stats ? String(stats.totalMatches) : '—'} sub="total" />
        <Stat
          label={t('profile.winrate')}
          value={stats ? `${winrate}%` : '—'}
          sub={stats ? `${stats.wins} W · ${stats.losses} L · ${stats.draws} D` : '— W · — L · — D'}
          accent="var(--green-text)"
        />
        <Stat label={t('profile.streak')} value={stats ? String(stats.winStreak) : '—'} sub="current" accent="var(--amber-text)" />
      </div>
      {failed && <LoadFailed error={statsError} onRetry={onRetryStats} compact />}
    </>
  );
}
