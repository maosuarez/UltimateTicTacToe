import type { FC } from 'react';
import { View, Text, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { Player, TerminationReason } from '@ultimate-tricki/types';
import { Mark } from '../game/Mark';
import { onlineStyles as s } from './styles';

interface Props {
  winner: Player | 'draw';
  mySide: Player | null;
  reason: TerminationReason | null;
  winnerName: string | null;
  moves: number;
  saveLabel: string;
  onBack: () => void;
}

const REASON_TEXT: Record<TerminationReason, string> = {
  grid_victory: 'Won on the board',
  resignation: 'By resignation',
  timeout: 'On time',
  abandonment: 'Opponent abandoned the match',
  agent_failure: 'The agent failed to move',
};

export const OnlineResultView: FC<Props> = ({ winner, mySide, reason, winnerName, moves, saveLabel, onBack }) => {
  const draw = winner === 'draw';
  const won = !draw && winner === mySide;
  const title = draw ? 'Draw' : won ? 'Victory' : 'Defeat';
  const color = draw ? colors.text : won ? colors.green : colors.redHi;
  return (
    <View style={[s.page, s.center]}>
      {!draw && <Mark player={winner} size={56} />}
      <Text style={{ color, fontSize: 34, fontWeight: '800' }}>{title}</Text>
      {winnerName && !draw && <Text style={s.body}>{winnerName} wins</Text>}
      <Text style={s.caption}>{reason ? REASON_TEXT[reason] : ''} · {moves} moves</Text>
      <Text style={s.caption}>{saveLabel}</Text>
      <Pressable style={[s.btn, { alignSelf: 'stretch' }]} onPress={onBack}>
        <Text style={s.btnText}>Back to home</Text>
      </Pressable>
    </View>
  );
};
