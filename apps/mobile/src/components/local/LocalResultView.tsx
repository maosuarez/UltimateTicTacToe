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
import { SaveFailed } from './SaveFailed';

interface Props {
  game: GameState;
  winner: Player | 'draw';
  reason: TerminationReason | null;
  playerX: string;
  playerO: string;
  /** The rival, in a game against the AI. */
  botLevel: BotLevel | null;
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
export const LocalResultView: FC<Props> = ({ game, winner, reason, playerX, playerO, botLevel, stats, save, onRematch, onPlayLevel, onChoose, onHome, onViewBoard, animate }) => {
  const { t } = useTranslation();
  const myAvatar = useMyAvatar();
  const vsBot = botLevel !== null;
  const botText = (level: BotLevel): string => `${BOTS.find((b) => b.level === level)!.name} · ${t(`bot.${level}`)}`;
  const nameX = displayLocalName(playerX, t);
  const nameO = vsBot ? BOTS.find((b) => b.level === botLevel)!.name : displayLocalName(playerO, t);
  const outcome: Outcome = winner === 'draw' ? 'draw' : vsBot && winner === 'O' ? 'loss' : 'win';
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
      left={{ side: 'X', name: nameX, boards: stats.boardsX, avatarUrl: vsBot ? myAvatar : null }}
      right={{ side: 'O', name: nameO, boards: stats.boardsO, bot: botLevel }}
      notice={<SaveFailed save={save} />}
      primary={primary}
      secondary={secondary}
      onHome={onHome}
      onViewBoard={onViewBoard}
      animate={animate}
    />
  );
};
