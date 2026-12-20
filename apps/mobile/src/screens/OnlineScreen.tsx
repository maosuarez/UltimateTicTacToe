// Online multiplayer screen: thin orchestrator over src/components/online/*.
// Same room lifecycle and server-authoritative protocol as apps/web, driven by
// useOnlineGame (menu -> room lobby -> game -> result).
import { useState, type FC } from 'react';
import { useGameStore } from '../stores/gameStore';
import { useNetworkStore } from '../stores/network.store';
import { useUserStore } from '../stores/userStore';
import { useOnlineGame } from '../hooks/useOnlineGame';
import { useOnlineResultSave, type ResultSaveState } from '../hooks/useOnlineResultSave';
import { useOnlineRatingResult } from '../hooks/useOnlineRatingResult';
import { useResultStats } from '../hooks/useResultStats';
import { readMyRating } from '../hooks/readMyRating';
import { useMyUsername } from '../hooks/useMyUsername';
import { ProfileGate } from '../components/online/ProfileGate';
import { OnlineMenu } from '../components/online/OnlineMenu';
import { RoomLobby } from '../components/online/RoomLobby';
import { LobbyFailed } from '../components/online/LobbyFailed';
import { OnlineGameView } from '../components/online/OnlineGameView';
import { OnlineResultView } from '../components/online/OnlineResultView';
import { LeaveMatchDialog } from '../components/online/LeaveMatchDialog';
import { useLeaveConfirm } from '../hooks/useLeaveConfirm';
import { useBackInterceptor } from '../hooks/useBackInterceptor';
import type { Screen } from '../types/navigation.types';

interface OnlineScreenProps { onNavigate: (screen: Screen) => void }

const SAVE_LABEL: Record<ResultSaveState, string> = {
  idle: '',
  saving: 'Saving to history…',
  saved: 'Saved to history',
  error: 'Could not save to history',
};

export const OnlineScreen: FC<OnlineScreenProps> = ({ onNavigate }) => {
  const [started, setStarted] = useState(false);
  const { guestName } = useUserStore();
  const { status, roomCode, mySide, players, phase, myPlayerId, isHost, chatItems, activeMatchId, failure, listingFailed } = useNetworkStore();
  const { game, playerX, playerO, gameWinner, terminationReason, timeX, timeO, timeControl, makeMove, tickTimer } = useGameStore();
  const online = useOnlineGame(() => setStarted(true));
  const saveState = useOnlineResultSave();
  const rating = useOnlineRatingResult();
  const stats = useResultStats();
  const me = useMyUsername();

  const leaveRoom = (): void => {
    online.cleanupRoom();
    online.reset();
    useGameStore.getState().resetGame();
    setStarted(false);
  };
  const leave = (): void => {
    leaveRoom();
    onNavigate('home');
  };

  const playing = phase === 'playing' && started;
  const matchLive = playing && gameWinner === null;
  const leaveConfirm = useLeaveConfirm(matchLive, leave);
  // A lobby holds nothing worth confirming, so Back there returns to the menu.
  // Menu, ProfileGate and the loading placeholder fall through to App (home).
  useBackInterceptor(() => {
    if (leaveConfirm.dismiss()) return true;
    if (playing) {
      if (gameWinner === null) leaveConfirm.requestLeave();
      else leave();
      return true;
    }
    if (roomCode) {
      leaveRoom();
      return true;
    }
    return false;
  });

  if (playing && gameWinner !== null) {
    return (
      <OnlineResultView
        winner={gameWinner}
        mySide={mySide}
        reason={terminationReason}
        winnerName={gameWinner === 'X' ? playerX : gameWinner === 'O' ? playerO : null}
        moves={game.history.length}
        saveLabel={SAVE_LABEL[saveState]}
        rating={rating}
        stats={stats}
        onBack={leave}
      />
    );
  }

  if (playing) {
    return (
      <>
        <OnlineGameView
          game={game}
          mySide={mySide}
          playerX={playerX}
          playerO={playerO}
          timeX={timeX}
          timeO={timeO}
          unlimited={timeControl.unlimited}
          status={status}
          onMove={(sb, cell) => {
            makeMove(sb, cell);
            online.sendMove(sb, cell);
          }}
          onTick={tickTimer}
          onResign={online.sendResign}
        />
        <LeaveMatchDialog visible={leaveConfirm.open} authoritative={!!activeMatchId} onLeave={leaveConfirm.confirmLeave} onStay={leaveConfirm.stay} />
      </>
    );
  }

  if (roomCode && failure !== null) {
    return <LobbyFailed reason={failure} roomCode={roomCode} onRetry={online.retryConnection} onLeave={leaveRoom} />;
  }

  if (roomCode) {
    return (
      <RoomLobby
        roomCode={roomCode}
        status={status}
        players={players}
        myPlayerId={myPlayerId}
        isHost={isHost}
        chatItems={chatItems}
        listingFailed={listingFailed}
        onReady={online.sendReady}
        onStart={online.sendStartGame}
        onChat={online.sendChat}
        onLeave={leaveRoom}
      />
    );
  }

  if (me.status !== 'ready') {
    return <ProfileGate failed={me.status === 'failed'} onRetry={me.retry} onBack={() => onNavigate('home')} />;
  }

  return (
    <OnlineMenu
      defaultName={guestName ?? (me.username || 'Player')}
      onCreate={(name, isPublic, tc, rated) => void readMyRating().then((elo) => online.createRoom(name, isPublic, elo ?? 0, tc.timeControl, rated))}
      onJoin={(code, name) => online.joinRoom(code, name)}
      onBack={() => onNavigate('home')}
      onPlayLocal={() => onNavigate('local')}
    />
  );
};
