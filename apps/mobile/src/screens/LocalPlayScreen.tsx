// Games on this phone, hot-seat or against a bot (`vsBot`): setup form -> game -> result, saved by itself.
// Same game loop as apps/web/src/app/play/page.tsx via useGameStore/game-core.
import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { timed } from '@ultimate-tricki/game-core';
import { useGameStore } from '../stores/gameStore';
import { useHomeStore } from '../stores/homeStore';
import { useLocalMatchSave } from '../hooks/useLocalMatchSave';
import { useEndedAt, useMatchId } from '../hooks/useMatchEnd';
import { useResultStats } from '../hooks/useResultStats';
import { useBotTurn } from '../hooks/useBotTurn';
import { useLeaveConfirm } from '../hooks/useLeaveConfirm';
import { useBackInterceptor } from '../hooks/useBackInterceptor';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { LocalSetupForm } from '../components/local/LocalSetupForm';
import { BotSetup } from '../components/local/BotSetup';
import { LocalGameView } from '../components/local/LocalGameView';
import { LocalResultView } from '../components/local/LocalResultView';
import type { BotLevel } from '../services/ai/bots';
import type { Screen } from '../types/navigation.types';

interface LocalPlayScreenProps {
  onNavigate: (screen: Screen) => void;
  vsBot?: boolean;
}

export const LocalPlayScreen: FC<LocalPlayScreenProps> = ({ onNavigate, vsBot = false }) => {
  const { t } = useTranslation();
  const { game, playerX, playerO, gameWinner, terminationReason, isActive, startedAt, timeControl, botLevel, botSide, startLocalGame, startAiGame, makeMove, resetGame } = useGameStore();
  const botThinking = useBotTurn();
  const myName = botSide === 'X' ? playerO : playerX;
  // The game whose final board was opened from the result, which then does not play its entrance again.
  const [board, setBoard] = useState<{ of: string | null; open: boolean }>({ of: null, open: false });
  const seenBoard = board.of !== null && board.of === startedAt;
  const showBoard = seenBoard && board.open;
  const closeBoard = (): void => setBoard({ of: startedAt, open: false });
  const endedAtMs = useEndedAt();
  const stats = useResultStats();
  const save = useLocalMatchSave(useMatchId(), endedAtMs);

  // Nothing to lose on an empty or finished board, so no confirmation there.
  const inProgress = isActive && gameWinner === null && game.history.length > 0;
  /** The same players, or the same rival, on an empty board. */
  const restart = (): void => {
    if (botLevel !== null) startAiGame(myName, botLevel);
    else startLocalGame(playerX, playerO, timeControl);
  };
  const playLevel = (level: BotLevel): void => {
    useHomeStore.getState().setBotLevel(level);
    startAiGame(myName, level);
  };
  const newGame = useLeaveConfirm(inProgress, restart);
  const home = (): void => {
    resetGame();
    onNavigate('home');
  };
  const leaveConfirm = useLeaveConfirm(inProgress, home);
  // On the setup form Back is left to App (home); in a game it asks, on the summary it goes home.
  useBackInterceptor(() => {
    if (newGame.dismiss() || leaveConfirm.dismiss()) return true;
    if (!isActive) return false;
    if (gameWinner !== null && showBoard) closeBoard();
    else leaveConfirm.requestLeave();
    return true;
  });

  if (!isActive && vsBot) return <BotSetup onStart={(name, level) => startAiGame(name, level)} onHome={() => onNavigate('home')} />;
  if (!isActive) {
    return <LocalSetupForm onStart={(x, o) => startLocalGame(x, o, timed(300))} onHome={() => onNavigate('home')} />;
  }

  if (gameWinner !== null && stats !== null && !showBoard) {
    return (
      <LocalResultView
        game={game}
        winner={gameWinner}
        reason={terminationReason}
        playerX={playerX}
        playerO={playerO}
        botLevel={botLevel}
        botSide={botSide}
        stats={stats}
        save={save}
        onRematch={restart}
        onPlayLevel={playLevel}
        onChoose={resetGame}
        onHome={home}
        onViewBoard={() => setBoard({ of: startedAt, open: true })}
        animate={!seenBoard}
      />
    );
  }

  const over = gameWinner !== null;
  return (
    <>
      <LocalGameView
        game={game}
        winner={gameWinner}
        playerX={playerX}
        playerO={playerO}
        botLevel={botLevel}
        botSide={botSide}
        botThinking={botThinking}
        onMove={makeMove}
        primaryLabel={over ? t('local.backToResult') : t('local.newGame')}
        onPrimary={over ? closeBoard : newGame.requestLeave}
        onHome={over ? home : leaveConfirm.requestLeave}
      />
      <ConfirmDialog
        visible={newGame.open}
        title={t('local.newGameTitle')}
        message={t('local.lostBody')}
        confirmLabel={t('local.newGame')}
        cancelLabel={t('common.keepPlaying')}
        onConfirm={newGame.confirmLeave}
        onCancel={newGame.stay}
      />
      <ConfirmDialog
        visible={leaveConfirm.open}
        title={t('local.leaveTitle')}
        message={t('local.lostBody')}
        confirmLabel={t('local.leave')}
        cancelLabel={t('common.keepPlaying')}
        onConfirm={leaveConfirm.confirmLeave}
        onCancel={leaveConfirm.stay}
      />
    </>
  );
};
