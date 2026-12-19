'use client';

import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useMatchRating } from '@/hooks/useMatchRating';

/** Rated or Casual, for the lobby and the match screen. */
export function RatedChip(): React.ReactElement {
  const { t } = useTranslation();
  const { rating } = useMatchRating();
  return (
    <span className={`chip ${rating === 'rated' ? 'amber' : ''}`} data-testid="rated-chip" data-rating={rating}>
      <Icon name={rating === 'rated' ? 'trophy' : 'users'} size={11} />
      {t(rating === 'rated' ? 'game.matchRated' : 'game.matchCasual')}
    </span>
  );
}
