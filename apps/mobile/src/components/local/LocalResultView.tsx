import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameState, Player, TerminationReason } from '@ultimate-tricki/types';
import { BOTS, nextLevel, type BotLevel } from '../../services/ai/bots';
import { useMyAvatar } from '../../hooks/useMatchProfiles';
import type { LocalSave } from '../../hooks/useLocalMatchSave';
import type { MatchStatsData } from '../../hooks/useResultStats';
import { displayLocalName } from '../../utils/playerName';
import { endingText, joinLine, outcomeTitle, shortDuration, winnerTitle, type Outcome } from '../../utils/resultText';
import type { ResultAction } from '../result/ResultFooter';
import { ResultView } from '../result/ResultView';
import type { ResultPlayer } from '../result/ResultScore';
import { SaveFailed } from './SaveFailed';

interface Props {
  game: GameState;
  winner: Player | 'draw';
  reason: TerminationReason | null;
  playerX: string;
  playerO: string;
  /** The rival, in a game against the AI. */
  botLevel: BotLevel | null;
  botSide?: Player | null;
  stats: MatchStatsData;
  save: LocalSave;
  onRematch: () => void;
  /** Against a bot: the same player against this one. */
  onPlayLevel: (level: BotLevel) => void;
  /** Back to where the rival, or the names, are chosen. */
  onChoose: () => void;
  onHome: () => void;
  onViewBoard: () => void;
  animate?: boolean;
}

/** End of a game on this phone. A win against a bot leads to the next one. */
export const LocalResultView: FC<Props> = ({ game, winner, reason, playerX, playerO, botLevel, botSide = null, stats, save, onRematch, onPlayLevel, onChoose, onHome, onViewBoard, animate }) => {
  const { t } = useTranslation();
  const myAvatar = useMyAvatar();
  const vsBot = botLevel !== null;
  const botText = (level: BotLevel): string => `${BOTS.find((b) => b.level === level)!.name} · ${t(`bot.${level}`)}`;
  const nameOf = (side: Player): string => (vsBot && side === botSide ? BOTS.find((b) => b.level === botLevel)!.name : displayLocalName(side === 'X' ? playerX : playerO, t));
  const [nameX, nameO] = [nameOf('X'), nameOf('O')];
  const player = (side: Player): ResultPlayer => ({
    side,
    name: nameOf(side),
    boards: side === 'X' ? stats.boardsX : stats.boardsO,
    avatarUrl: vsBot && side !== botSide ? myAvatar : null,
    bot: side === botSide ? botLevel : null,
  });
  const outcome: Outcome = winner === 'draw' ? 'draw' : vsBot && winner === botSide ? 'loss' : 'win';
  const beaten = vsBot && outcome === 'win' && reason !== 'timeout';
  const loser = outcome === 'loss' ? null : winner === 'X' ? nameO : nameX;
  const harder = vsBot && outcome === 'win' ? nextLevel(botLevel) : null;

  const rematch: ResultAction = {
    icon: 'replay',
    label: t('result.rematch'),
    detail: vsBot ? botText(botLevel) : t('result.versus', { x: nameX, o: nameO }),
    onPress: onRematch,
  };
  const primary: ResultAction = harder === null ? rematch : { icon: 'up', label: t('result.levelUp'), detail: botText(harder), onPress: () => onPlayLevel(harder) };
  const secondary: ResultAction = harder !== null
    ? { ...rematch, detail: undefined }
    : { icon: vsBot ? 'cpu' : 'user-plus', label: t(vsBot ? 'result.otherLevel' : 'result.otherPlayers'), onPress: onChoose };

  return (
    <ResultView
      game={game}
      winner={winner}
      outcome={outcome}
      title={vsBot || winner === 'draw' ? outcomeTitle(outcome, t) : winnerTitle(winner, nameX, nameO, t)}
      line={joinLine(beaten ? t('result.beatLevel', { level: t(`bot.${botLevel}`) }) : endingText(outcome, reason, loser, t), shortDuration(stats.durationSeconds))}
      left={player(vsBot && botSide === 'X' ? 'O' : 'X')}
      right={player(vsBot && botSide === 'X' ? 'X' : 'O')}
      notice={<SaveFailed save={save} />}
      primary={primary}
      secondary={secondary}
      onHome={onHome}
      onViewBoard={onViewBoard}
      animate={animate}
    />
  );
};
