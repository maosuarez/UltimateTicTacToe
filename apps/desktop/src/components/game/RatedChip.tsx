import { Icon } from '../ui';
import { useMatchRating } from '@/hooks/useMatchRating';

/** Rated or Casual, for the lobby and the match screen. */
export function RatedChip(): React.ReactElement {
  const { rating } = useMatchRating();
  return (
    <span className={`chip ${rating === 'rated' ? 'amber' : ''}`} data-testid="rated-chip" data-rating={rating}>
      <Icon name={rating === 'rated' ? 'trophy' : 'users'} size={11} />
      {rating === 'rated' ? 'Rated' : 'Casual'}
    </span>
  );
}
