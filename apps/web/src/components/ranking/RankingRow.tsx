'use client';

import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import type { RankingEntry } from '@/types/api.types';
import { Avatar } from '@/components/ui';
import { useFormat } from '@/hooks/useFormat';

interface RankingRowProps { entry: RankingEntry; mine: boolean; onOpen: (userId: string) => void }

/** One player of the ladder, below the podium. The reader's own row stays in view while scrolling. */
export const RankingRow = memo(function RankingRow({ entry, mine, onOpen }: RankingRowProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { profile, stats, rank } = entry;
  const meta = stats.totalMatches > 0
    ? t('ranking.meta', { count: stats.totalMatches, percent: format.percent(stats.wins / stats.totalMatches) })
    : t('ranking.noMatches');
  return (
    <button type="button" className={`card ranking-row${mine ? ' mine' : ''}`} data-testid={mine ? 'ranking-mine' : undefined} onClick={() => onOpen(profile.id)}>
      <span className="ranking-rank t-mono">{rank}</span>
      <Avatar name={profile.username} userId={profile.id} avatarUrl={profile.avatarUrl} size={40} />
      <span className="ranking-who">
        <span className="ranking-name">{profile.username}{mine && <span className="chip blue">{t('ranking.you')}</span>}</span>
        <span className="t-cap">{meta}</span>
      </span>
      <span className="ranking-rating t-mono">{format.number(profile.rating)}</span>
    </button>
  );
});
