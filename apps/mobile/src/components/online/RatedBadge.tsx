import type { FC } from 'react';
import { Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { useMatchRating } from '../../hooks/useMatchRating';
import { onlineStyles as s } from './styles';

/** Rated or Casual, for the lobby, the match and the result. */
export const RatedBadge: FC = () => {
  const { rating } = useMatchRating();
  return (
    <Text testID="rated-badge" style={{ color: rating === 'rated' ? colors.amber : colors.text2, fontSize: 12, fontWeight: '700' }}>
      {rating === 'rated' ? 'Rated' : 'Casual'}
    </Text>
  );
};

/** Warns the joining player that the lobby showed another rating than the one the server stored. */
export const RatedMismatch: FC = () => {
  const { mismatch } = useMatchRating();
  if (!mismatch) return null;
  return (
    <Text testID="rated-mismatch" style={[s.caption, { color: colors.amber }]}>
      The lobby showed a different rating than the one the server stored for this match. The stored one applies.
    </Text>
  );
};

/** Tells both players, before the match starts, whether it changes ratings. */
export const RatedNotice: FC = () => {
  const { rating, noAccount } = useMatchRating();
  const text = noAccount
    ? 'This match will not be rated: a player has no account.'
    : rating === 'rated' ? 'Both ratings change.' : 'Ratings stay the same. The match still counts in your history.';
  return (
    <>
      <Text testID="lobby-rated" style={s.caption}>{text}</Text>
      <RatedMismatch />
    </>
  );
};
