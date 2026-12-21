import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { useMatchRating } from '../../hooks/useMatchRating';
import { onlineStyles as s } from './styles';

/** Rated or Casual, for the lobby, the match and the result. */
export const RatedBadge: FC = () => {
  const { t } = useTranslation();
  const { rating } = useMatchRating();
  return (
    <Text testID="rated-badge" style={{ color: rating === 'rated' ? colors.amber : colors.text2, fontSize: 12, fontWeight: '700' }}>
      {rating === 'rated' ? t('rated.rated') : t('rated.casual')}
    </Text>
  );
};

/** Warns the joining player that the lobby showed another rating than the one the server stored. */
export const RatedMismatch: FC = () => {
  const { t } = useTranslation();
  const { mismatch } = useMatchRating();
  if (!mismatch) return null;
  return (
    <Text testID="rated-mismatch" style={[s.caption, { color: colors.amber }]}>
      {t('rated.mismatch')}
    </Text>
  );
};

/** Tells both players, before the match starts, whether it changes ratings. */
export const RatedNotice: FC = () => {
  const { t } = useTranslation();
  const { rating, noAccount } = useMatchRating();
  const text = noAccount
    ? t('rated.noAccount')
    : rating === 'rated' ? t('rated.ratedNotice') : t('rated.casualNotice');
  return (
    <>
      <Text testID="lobby-rated" style={s.caption}>{text}</Text>
      <RatedMismatch />
    </>
  );
};
