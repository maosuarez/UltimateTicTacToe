import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { GameState, Player } from '@ultimate-tricki/types';
import { winnerText } from '../../utils/matchSummary';
import { displayLocalName } from '../../utils/playerName';
import { FormScreen } from '../ui/FormScreen';
import { BackLink } from '../ui/BackLink';
import { Board } from '../game/Board';
import { Mark } from '../game/Mark';
import { onlineStyles as s } from '../online/styles';

interface Props {
  game: GameState;
  winner: Player | 'draw' | null;
  playerX: string;
  playerO: string;
  onMove: (sb: number, cell: number) => void;
  /** Left action: New game while playing, back to the summary once over. */
  primaryLabel: string;
  onPrimary: () => void;
  onHome: () => void;
}

// Space the game view keeps besides the board: padding, status row, gaps and the actions row.
const BOARD_CHROME = { width: 12, height: 24 + 28 + 12 + 12 + 44 };

export const LocalGameView: FC<Props> = ({ game, winner, playerX, playerO, onMove, primaryLabel, onPrimary, onHome }) => {
  const { t } = useTranslation();
  return (
  <FormScreen contentStyle={[s.center, { flexGrow: 1, gap: 12, paddingHorizontal: 6, paddingVertical: 12 }]}>
    <View style={[s.row, { gap: 10, height: 28 }]}>
      {winner === null && <Mark player={game.turn} size={22} />}
      <Text style={[s.h2, { color: colors.text }]} accessibilityLiveRegion="polite">
        {winner === null ? t('local.turn', { name: displayLocalName(game.turn === 'X' ? playerX : playerO, t) }) : winnerText(winner, playerX, playerO, t)}
      </Text>
    </View>
    <Board game={game} canInteract={winner === null} onMove={onMove} chrome={BOARD_CHROME} />
    <View style={[s.row, { gap: 16 }]}>
      <Pressable style={s.btnSecondary} onPress={onPrimary} accessibilityRole="button">
        <Text style={s.btnSecondaryText}>{primaryLabel}</Text>
      </Pressable>
      <BackLink label={t('common.home')} onPress={onHome} />
    </View>
  </FormScreen>
  );
};
