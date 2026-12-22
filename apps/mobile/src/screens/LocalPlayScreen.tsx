// Games on this phone, hot-seat or against a bot (`vsBot`): setup form -> game -> result summary with one Save.
// Same game loop as apps/web/src/app/play/page.tsx via useGameStore/game-core.
import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { timed } from '@ultimate-tricki/game-core';
import { useGameStore } from '../stores/gameStore';
import { useUserStore } from '../stores/userStore';
import { isSupabaseConfigured } from '../services/supabase.service';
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
import type { Screen } from '../types/navigation.types';

interface LocalPlayScreenProps {
  onNavigate: (screen: Screen) => void;
  vsBot?: boolean;
}

export const LocalPlayScreen: FC<LocalPlayScreenProps> = ({ onNavigate, vsBot = false }) => {
  const { t } = useTranslation();
  const { game, playerX, playerO, gameWinner, isActive, startedAt, timeControl, botLevel, startLocalGame, startAiGame, makeMove, resetGame } = useGameStore();
  const signedIn = useUserStore((s) => s.session !== null);
  const botThinking = useBotTurn();
  // The game whose final board is open instead of the summary.
  const [boardOf, setBoardOf] = useState<string | null>(null);
  const showBoard = boardOf !== null && boardOf === startedAt;
  const endedAtMs = useEndedAt();
  const stats = useResultStats();
  const save = useLocalMatchSave(useMatchId(), endedAtMs);

  // Nothing to lose on an empty or finished board, so no confirmation there.
  const inProgress = isActive && gameWinner === null && game.history.length > 0;
  const newGame = useLeaveConfirm(inProgress, resetGame);
  const home = (): void => {
    resetGame();
    onNavigate('home');
  };
  const leaveConfirm = useLeaveConfirm(inProgress, home);
  // On the setup form Back is left to App (home); in a game it asks, on the summary it goes home.
  useBackInterceptor(() => {
    if (newGame.dismiss() || leaveConfirm.dismiss()) return true;
    if (!isActive) return false;
    if (gameWinner !== null && showBoard) setBoardOf(null);
    else leaveConfirm.requestLeave();
    return true;
  });

  const rematch = (): void => {
    if (botLevel !== null) startAiGame(playerX, botLevel);
    else startLocalGame(playerX, playerO, timeControl);
  };

  if (!isActive && vsBot) return <BotSetup onStart={startAiGame} onHome={() => onNavigate('home')} />;
  if (!isActive) {
    return <LocalSetupForm onStart={(x, o) => startLocalGame(x, o, timed(300))} onHome={() => onNavigate('home')} />;
  }

  if (gameWinner !== null && stats !== null && !showBoard) {
    return (
      <LocalResultView
        winner={gameWinner}
        playerX={playerX}
        playerO={playerO}
        vsBot={vsBot}
        stats={stats}
        save={save}
        onRematch={rematch}
        onHome={home}
        onViewBoard={() => setBoardOf(startedAt)}
        onSignIn={!signedIn && isSupabaseConfigured() ? () => onNavigate('account') : null}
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
        botThinking={botThinking}
        onMove={makeMove}
        primaryLabel={over ? t('local.backToResult') : t('local.newGame')}
        onPrimary={over ? () => setBoardOf(null) : newGame.requestLeave}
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
