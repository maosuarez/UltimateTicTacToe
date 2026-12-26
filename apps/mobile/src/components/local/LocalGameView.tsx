import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameState, Player } from '@ultimate-tricki/types';
import { BOTS, type BotLevel } from '../../services/ai/bots';
import { useMyAvatar } from '../../hooks/useMatchProfiles';
import { displayLocalName } from '../../utils/playerName';
import { ScoreValue } from '../match/CardValue';
import { MatchOptionsSheet } from '../match/MatchOptionsSheet';
import { MatchView, type MatchPlayer } from '../match/MatchView';

interface Props {
  game: GameState;
  winner: Player | 'draw' | null;
  playerX: string;
  playerO: string;
  /** The rival, in a game against the AI. */
  botLevel?: BotLevel | null;
  botSide?: Player | null;
  /** The bot is choosing its move: the board waits. */
  botThinking?: boolean;
  onMove: (sb: number, cell: number) => void;
  /** Second action: New game while playing, back to the summary once over. */
  primaryLabel: string;
  onPrimary: () => void;
  onHome: () => void;
}

export const LocalGameView: FC<Props> = ({ game, winner, playerX, playerO, botLevel = null, botSide = null, botThinking = false, onMove, primaryLabel, onPrimary, onHome }) => {
  const { t } = useTranslation();
  const [options, setOptions] = useState(false);
  const myAvatar = useMyAvatar();
  const over = winner !== null;
  // Two players on one phone: X sits below.
  const mySide: Player = botSide === 'X' ? 'O' : 'X';
  const highlight = over ? (winner === 'draw' ? null : winner) : game.turn;

  const subtitle = (side: Player): string => {
    if (winner === 'draw') return t('match.draw');
    if (winner === side) return t('match.won');
    if (!over && game.turn === side) {
      if (botLevel === null) return t('match.localTurn');
      return t(side === mySide ? 'match.yourTurn' : 'match.thinking');
    }
    if (botLevel === null) return t('match.player', { side });
    return side === mySide ? t('match.you') : t('match.bot', { level: t(`bot.${botLevel}`) });
  };
  const player = (side: Player): MatchPlayer => {
    const won = game.sb.filter((sb) => sb.winner === side).length;
    const bot = side !== mySide ? BOTS.find((b) => b.level === botLevel) : undefined;
    return {
      side,
      name: bot?.name ?? displayLocalName(side === 'X' ? playerX : playerO, t),
      subtitle: subtitle(side),
      bot: bot?.level,
      avatarUrl: botLevel !== null && side === mySide ? myAvatar : null,
      value: <ScoreValue side={side} won={won} active={highlight === side} />,
      valueLabel: t('match.boardsWon', { count: won }),
    };
  };

  return (
    <>
      <MatchView
        game={game}
        over={over}
        rival={player(mySide === 'X' ? 'O' : 'X')}
        me={player(mySide)}
        highlight={highlight}
        canInteract={!over && !botThinking}
        onMove={onMove}
        dock={[
          { icon: 'home', label: t('common.home'), onPress: onHome },
          { icon: over ? 'flag' : 'replay', label: primaryLabel, onPress: onPrimary },
          { icon: 'sliders', label: t('settings.title'), onPress: () => setOptions(true) },
        ]}
      />
      <MatchOptionsSheet visible={options} title={t('settings.title')} onClose={() => setOptions(false)} />
    </>
  );
};
