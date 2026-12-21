import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { formatRatingChange, type RatingResult } from '@ultimate-tricki/game-core';
import type { Player, TerminationReason } from '@ultimate-tricki/types';
import { Mark } from '../game/Mark';
import { MatchStats, type MatchStatsData } from '../result/MatchStats';
import type { ResultSaveState } from '../../hooks/useOnlineResultSave';
import { useAnnounce } from '../../hooks/useAnnounce';
import { RatedBadge } from './RatedBadge';
import { onlineStyles as s } from './styles';

interface Props {
  winner: Player | 'draw';
  mySide: Player | null;
  reason: TerminationReason | null;
  winnerName: string | null;
  moves: number;
  saveState: ResultSaveState;
  /** What the server stored for the viewer's rating; null until known. */
  rating: RatingResult | null;
  /** Boards and duration; null when not known. */
  stats?: MatchStatsData | null;
  onBack: () => void;
}

const SAVE_KEY: Record<ResultSaveState, string | null> = {
  idle: null,
  saving: 'online.saving',
  saved: 'online.saved',
  error: 'online.saveError',
};

const RatingLine: FC<{ rating: RatingResult | null }> = ({ rating }) => {
  const { t } = useTranslation();
  if (rating === null || rating.status === 'unavailable') return null;
  if (rating.status === 'waiting') return <Text style={s.caption} testID="result-rating">{t('online.ratingWaiting')}</Text>;
  if (rating.status === 'unrated') return <Text style={s.caption} testID="result-rating">{t('online.ratingUnrated')}</Text>;
  const color = rating.change > 0 ? colors.green : rating.change < 0 ? colors.redHi : colors.text;
  return (
    <View testID="result-rating" style={{ alignItems: 'center', gap: 2 }}>
      <Text testID="result-rating-change" style={{ color, fontSize: 22, fontWeight: '800' }}>{formatRatingChange(rating.change)}</Text>
      {rating.newRating !== null && <Text testID="result-rating-new" style={s.caption}>{t('online.newRating', { rating: rating.newRating })}</Text>}
    </View>
  );
};

export const OnlineResultView: FC<Props> = ({ winner, mySide, reason, winnerName, moves, saveState, rating, stats = null, onBack }) => {
  const { t } = useTranslation();
  const draw = winner === 'draw';
  const won = !draw && winner === mySide;
  const title = draw ? t('result.draw') : won ? t('result.victory') : t('result.defeat');
  const color = draw ? colors.text : won ? colors.green : colors.redHi;
  useAnnounce(winnerName && !draw ? t('online.announceWins', { title, name: winnerName }) : title);
  return (
    <View style={[s.page, s.center]}>
      {!draw && <Mark player={winner} size={56} />}
      <Text style={{ color, fontSize: 34, fontWeight: '800' }} accessibilityRole="header" accessibilityLiveRegion="polite">{title}</Text>
      {winnerName && !draw && <Text style={s.body}>{t('online.wins', { name: winnerName })}</Text>}
      <Text style={s.caption}>{t('online.reasonMoves', { reason: reason ? t(`result.reasons.${reason}`) : '', moves: t('history.moves', { count: moves }) })}</Text>
      {stats && <MatchStats {...stats} />}
      <RatedBadge />
      <RatingLine rating={rating} />
      <Text style={s.caption}>{SAVE_KEY[saveState] ? t(SAVE_KEY[saveState]) : ''}</Text>
      <Pressable style={[s.btn, { alignSelf: 'stretch' }]} onPress={onBack} accessibilityRole="button">
        <Text style={s.btnText}>{t('online.backHome')}</Text>
      </Pressable>
    </View>
  );
};
