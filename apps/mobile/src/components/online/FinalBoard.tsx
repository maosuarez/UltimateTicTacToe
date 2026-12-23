import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameState, Player } from '@ultimate-tricki/types';
import { useMatchProfiles } from '../../hooks/useMatchProfiles';
import { ScoreValue } from '../match/CardValue';
import { MatchView, type MatchPlayer } from '../match/MatchView';

interface Props {
  game: GameState;
  winner: Player | 'draw';
  mySide: Player | null;
  playerX: string;
  playerO: string;
  onBack: () => void;
  onHome: () => void;
}

/** The board of a finished online match at its full size, opened from the result. */
export const FinalBoard: FC<Props> = ({ game, winner, mySide, playerX, playerO, onBack, onHome }) => {
  const { t } = useTranslation();
  const profiles = useMatchProfiles();
  const mine: Player = mySide ?? 'X';
  const player = (side: Player): MatchPlayer => {
    const won = game.sb.filter((sb) => sb.winner === side).length;
    return {
      side,
      name: side === 'X' ? playerX : playerO,
      subtitle: winner === 'draw' ? t('match.draw') : winner === side ? t('match.won') : t('match.player', { side }),
      avatarUrl: (side === mine ? profiles.mine : profiles.rival)?.avatarUrl,
      value: <ScoreValue side={side} won={won} active={winner === side} />,
      valueLabel: t('match.boardsWon', { count: won }),
    };
  };
  return (
    <MatchView
      game={game}
      over
      rival={player(mine === 'X' ? 'O' : 'X')}
      me={player(mine)}
      highlight={winner === 'draw' ? null : winner}
      canInteract={false}
      onMove={() => {}}
      dock={[
        { icon: 'home', label: t('common.home'), onPress: onHome },
        { icon: 'flag', label: t('local.backToResult'), onPress: onBack },
      ]}
    />
  );
};
