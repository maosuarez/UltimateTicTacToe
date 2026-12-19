import type { FC } from 'react';
import { View, Text, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { formatRatingChange, type RatingResult } from '@ultimate-tricki/game-core';
import type { Player, TerminationReason } from '@ultimate-tricki/types';
import { Mark } from '../game/Mark';
import { MatchStats, type MatchStatsData } from '../result/MatchStats';
import { useAnnounce } from '../../hooks/useAnnounce';
import { RatedBadge } from './RatedBadge';
import { onlineStyles as s } from './styles';

interface Props {
  winner: Player | 'draw';
  mySide: Player | null;
  reason: TerminationReason | null;
  winnerName: string | null;
  moves: number;
  saveLabel: string;
  /** What the server stored for the viewer's rating; null until known. */
  rating: RatingResult | null;
  /** Boards and duration; null when not known. */
  stats?: MatchStatsData | null;
  onBack: () => void;
}

const REASON_TEXT: Record<TerminationReason, string> = {
  grid_victory: 'Won on the board',
  resignation: 'By resignation',
  timeout: 'On time',
  abandonment: 'Opponent abandoned the match',
  agent_failure: 'The agent failed to move',
};

const RatingLine: FC<{ rating: RatingResult | null }> = ({ rating }) => {
  if (rating === null || rating.status === 'unavailable') return null;
  if (rating.status === 'waiting') return <Text style={s.caption} testID="result-rating">Updating your rating…</Text>;
  if (rating.status === 'unrated') return <Text style={s.caption} testID="result-rating">Not rated: this match does not change your rating.</Text>;
  const color = rating.change > 0 ? colors.green : rating.change < 0 ? colors.redHi : colors.text;
  return (
    <View testID="result-rating" style={{ alignItems: 'center', gap: 2 }}>
      <Text testID="result-rating-change" style={{ color, fontSize: 22, fontWeight: '800' }}>{formatRatingChange(rating.change)}</Text>
      {rating.newRating !== null && <Text testID="result-rating-new" style={s.caption}>New rating {rating.newRating}</Text>}
    </View>
  );
};

export const OnlineResultView: FC<Props> = ({ winner, mySide, reason, winnerName, moves, saveLabel, rating, stats = null, onBack }) => {
  const draw = winner === 'draw';
  const won = !draw && winner === mySide;
  const title = draw ? 'Draw' : won ? 'Victory' : 'Defeat';
  const color = draw ? colors.text : won ? colors.green : colors.redHi;
  useAnnounce(winnerName && !draw ? `${title}. ${winnerName} wins` : title);
  return (
    <View style={[s.page, s.center]}>
      {!draw && <Mark player={winner} size={56} />}
      <Text style={{ color, fontSize: 34, fontWeight: '800' }} accessibilityRole="header" accessibilityLiveRegion="polite">{title}</Text>
      {winnerName && !draw && <Text style={s.body}>{winnerName} wins</Text>}
      <Text style={s.caption}>{reason ? REASON_TEXT[reason] : ''} · {moves} moves</Text>
      {stats && <MatchStats {...stats} />}
      <RatedBadge />
      <RatingLine rating={rating} />
      <Text style={s.caption}>{saveLabel}</Text>
      <Pressable style={[s.btn, { alignSelf: 'stretch' }]} onPress={onBack} accessibilityRole="button">
        <Text style={s.btnText}>Back to home</Text>
      </Pressable>
    </View>
  );
};
