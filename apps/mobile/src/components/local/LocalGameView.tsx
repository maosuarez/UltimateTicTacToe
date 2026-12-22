import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text } from 'react-native';
import type { GameState, Player } from '@ultimate-tricki/types';
import { winnerText } from '../../utils/matchSummary';
import { displayLocalName } from '../../utils/playerName';
import { FormScreen } from '../ui/FormScreen';
import { Button } from '../ui/Button';
import { Board } from '../game/Board';
import { Mark } from '../game/Mark';
import { onlineStyles as s } from '../online/styles';

interface Props {
  game: GameState;
  winner: Player | 'draw' | null;
  playerX: string;
  playerO: string;
  /** The bot is choosing its move: the board waits. */
  botThinking?: boolean;
  onMove: (sb: number, cell: number) => void;
  /** Second action: New game while playing, back to the summary once over. */
  primaryLabel: string;
  onPrimary: () => void;
  onHome: () => void;
}

// Space the game view keeps besides the board: the turn row and the actions, with their padding.
const BOARD_CHROME = { width: 12, height: 52 + (12 + 48 + 16) };

export const LocalGameView: FC<Props> = ({ game, winner, playerX, playerO, botThinking = false, onMove, primaryLabel, onPrimary, onHome }) => {
  const { t } = useTranslation();
  const turnName = displayLocalName(game.turn === 'X' ? playerX : playerO, t);
  return (
    <FormScreen
      contentStyle={s.game}
      header={
        <View style={[s.row, s.center, { height: 52, gap: 10, paddingHorizontal: 20 }]}>
          {winner === null && <Mark player={game.turn} size={22} />}
          <Text style={[s.h2, { flexShrink: 1 }]} numberOfLines={1} accessibilityLiveRegion="polite">
            {winner === null ? t(botThinking ? 'ai.thinking' : 'local.turn', { name: turnName }) : winnerText(winner, playerX, playerO, t)}
          </Text>
        </View>
      }
      footer={
        <View style={s.row}>
          <Button kind="secondary" style={s.half} label={t('common.home')} onPress={onHome} />
          <Button kind="secondary" style={s.half} label={primaryLabel} onPress={onPrimary} />
        </View>
      }
    >
      <Board game={game} canInteract={winner === null && !botThinking} onMove={onMove} chrome={BOARD_CHROME} />
    </FormScreen>
  );
};
