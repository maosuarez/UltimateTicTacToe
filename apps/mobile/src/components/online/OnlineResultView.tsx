import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import type { RatingResult } from '@ultimate-tricki/game-core';
import type { GameState, Player, TerminationReason } from '@ultimate-tricki/types';
import { colors } from '@ultimate-tricki/ui';
import { useMatchProfiles } from '../../hooks/useMatchProfiles';
import type { ResultSaveState } from '../../hooks/useOnlineResultSave';
import type { RematchOffer } from '../../hooks/useRematchOffer';
import type { MatchStatsData } from '../../hooks/useResultStats';
import { endingText, joinLine, outcomeTitle, shortDuration, type Outcome } from '../../utils/resultText';
import type { ResultAction } from '../result/ResultFooter';
import { ResultView } from '../result/ResultView';

interface Props {
  game: GameState;
  winner: Player | 'draw';
  mySide: Player | null;
  reason: TerminationReason | null;
  playerX: string;
  playerO: string;
  stats: MatchStatsData;
  saveState: ResultSaveState;
  /** What the server stored for the viewer's rating; null until known. */
  rating: RatingResult | null;
  offer: RematchOffer;
  onRematch: () => void;
  onNewRival: () => void;
  onHome: () => void;
  onViewBoard: () => void;
  animate?: boolean;
}

/** End of an online match: a rematch when both want it, or somebody new. */
export const OnlineResultView: FC<Props> = ({ game, winner, mySide, reason, playerX, playerO, stats, saveState, rating, offer, onRematch, onNewRival, onHome, onViewBoard, animate }) => {
  const { t } = useTranslation();
  const profiles = useMatchProfiles();
  const mine: Player = mySide ?? 'X';
  const { phase, rival } = offer;
  const outcome: Outcome = winner === 'draw' ? 'draw' : winner === mine ? 'win' : 'loss';
  const player = (side: Player, avatarUrl?: string | null) => ({ side, name: side === 'X' ? playerX : playerO, boards: side === 'X' ? stats.boardsX : stats.boardsO, avatarUrl });

  const newRival: ResultAction = { icon: 'user-plus', label: t('result.newRival'), onPress: onNewRival };
  const rematch: Record<Exclude<typeof phase, 'left'>, ResultAction> = {
    idle: { icon: 'replay', label: t('result.rematch'), detail: t('result.against', { name: rival }), onPress: onRematch },
    waiting: { icon: 'replay', label: t('rematch.waiting', { name: rival }), onPress: onRematch, busy: true },
    silent: { icon: 'replay', label: t('result.rematch'), detail: t('rematch.silent', { name: rival }), onPress: onRematch },
    invited: { icon: 'check', label: t('rematch.accept'), detail: t('result.waitsForYou', { name: rival }), onPress: onRematch },
    starting: { icon: 'replay', label: t('rematch.starting'), onPress: onRematch, busy: true },
  };

  return (
    <ResultView
      game={game}
      winner={winner}
      outcome={outcome}
      title={outcomeTitle(outcome, t)}
      line={phase === 'invited'
        ? t('rematch.invited', { name: rival })
        : joinLine(endingText(outcome, reason, outcome === 'loss' ? null : rival, t), shortDuration(stats.durationSeconds))}
      left={player(mine, profiles.mine?.avatarUrl)}
      right={player(mine === 'X' ? 'O' : 'X', profiles.rival?.avatarUrl)}
      rating={rating ?? { status: 'unavailable' }}
      notice={saveState === 'error' ? <Text style={styles.failed} accessibilityRole="alert">{t('online.saveError')}</Text> : null}
      primary={phase === 'left' ? { ...newRival, detail: t('rematch.left', { name: rival }) } : rematch[phase]}
      secondary={phase === 'left' ? null : newRival}
      onHome={onHome}
      onViewBoard={onViewBoard}
      animate={animate}
    />
  );
};

const styles = StyleSheet.create({ failed: { color: colors.redHi, fontSize: 14, textAlign: 'center' } });
