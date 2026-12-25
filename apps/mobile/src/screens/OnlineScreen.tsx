// Online multiplayer screen: thin orchestrator over src/components/online/*.
// Same room lifecycle and server-authoritative protocol as apps/web, driven by
// useOnlineGame (menu -> room lobby -> game -> result).
import { useEffect, useState, type FC } from 'react';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import type { TimeControl } from '@ultimate-tricki/types';
import { useChallengeStore } from '../stores/challenge.store';
import { useGameStore } from '../stores/gameStore';
import { useHomeStore } from '../stores/homeStore';
import { useLiveMatchStore } from '../stores/liveMatch.store';
import { useNetworkStore } from '../stores/network.store';
import { useUserStore } from '../stores/userStore';
import { isSupabaseConfigured } from '../services/supabase.service';
import { useOnlineGame } from '../hooks/useOnlineGame';
import { useQuickMatch } from '../hooks/useQuickMatch';
import { useChallengeRoom } from '../hooks/useChallengeRoom';
import { useOnlineResultSave } from '../hooks/useOnlineResultSave';
import { useOnlineRatingResult } from '../hooks/useOnlineRatingResult';
import { useRematchOffer } from '../hooks/useRematchOffer';
import { useResultStats } from '../hooks/useResultStats';
import { readMyRating } from '../hooks/readMyRating';
import { useMyUsername } from '../hooks/useMyUsername';
import { useGuestSession } from '../hooks/useGuestSession';
import { ProfileGate } from '../components/online/ProfileGate';
import { OnlineMenu } from '../components/online/OnlineMenu';
import { QuickSearch } from '../components/online/QuickSearch';
import { RoomLobby } from '../components/online/RoomLobby';
import { ChallengeWaiting } from '../components/challenge/ChallengeWaiting';
import { LobbyFailed } from '../components/online/LobbyFailed';
import { OnlineGameView } from '../components/online/OnlineGameView';
import { FinalBoard } from '../components/online/FinalBoard';
import { OnlineResultView } from '../components/online/OnlineResultView';
import { LeaveMatchDialog } from '../components/online/LeaveMatchDialog';
import { useLeaveConfirm } from '../hooks/useLeaveConfirm';
import { useBackInterceptor } from '../hooks/useBackInterceptor';
import type { Screen } from '../types/navigation.types';

interface OnlineScreenProps {
  onNavigate: (screen: Screen) => void;
  /** Look for a match with the time chosen on Home instead of showing the menu. */
  quick?: boolean;
}

export const OnlineScreen: FC<OnlineScreenProps> = ({ onNavigate, quick = false }) => {
  // A match continued from another device is already being played.
  const [started, setStarted] = useState(() => useNetworkStore.getState().phase === 'playing');
  const { guestName } = useUserStore();
  const { status, roomCode, mySide, players, phase, myPlayerId, isHost, chatItems, activeMatchId, failure, listingFailed, autoStart } = useNetworkStore();
  const challenging = useChallengeStore((s) => s.outgoing !== null || s.joining !== null);
  const { game, playerX, playerO, gameWinner, terminationReason, startedAt, timeX, timeO, timeControl, makeMove, tickTimer } = useGameStore();
  const online = useOnlineGame(() => setStarted(true), () => onNavigate('home'));
  const saveState = useOnlineResultSave();
  const rating = useOnlineRatingResult();
  const stats = useResultStats();
  const offer = useRematchOffer();
  // The match whose final board was opened from the result, which then does not play its entrance again.
  const [board, setBoard] = useState<{ of: string | null; open: boolean }>({ of: null, open: false });
  const seenBoard = board.of !== null && board.of === startedAt;
  // The rival's request is answered in the result.
  useEffect(() => { if (offer.phase === 'invited') setBoard((b) => ({ ...b, open: false })); }, [offer.phase]);
  const me = useMyUsername();
  const guest = useGuestSession();
  const myName = guest.status === 'ready' && me.status === 'ready' ? guestName ?? (me.username || 'Player') : null;
  // Without the cloud there is no list of rooms, so the menu is all there is.
  const [quickTime, setQuickTime] = useState<TimeControl | null>(() => (quick && isSupabaseConfigured() ? TIME_PRESETS[useHomeStore.getState().onlineChoice] : null));
  const searching = useQuickMatch(quickTime, myName, online);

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
  /** Back from a challenge that did not become a match. */
  const leaveChallenge = (): void => {
    useChallengeStore.getState().withdraw();
    leaveRoom();
    onNavigate('friends');
  };
  useChallengeRoom(myName, { ...online, leaveRoom: () => { leaveRoom(); setQuickTime(null); } });

  /** Somebody else, with the time of the match that ended. */
  const newRival = (): void => {
    // A copy: the same time again is still a new search.
    const time = isSupabaseConfigured() ? { ...useNetworkStore.getState().timeControl } : null;
    leaveRoom();
    setQuickTime(time);
  };

  const { blockNewMatch } = useLiveMatchStore.getState();
  const create = async (isPublic: boolean, time: TimeControl, rated: boolean): Promise<void> => {
    if (myName === null || await blockNewMatch()) return;
    online.createRoom(myName, isPublic, (await readMyRating()) ?? 0, time, rated);
  };
  const join = async (code: string): Promise<void> => {
    if (myName !== null && !(await blockNewMatch())) online.joinRoom(code, myName);
  };

  // A quick match has no menu behind it, so leaving its room goes home.
  const exitRoom = autoStart ? leaveChallenge : quickTime === null ? leaveRoom : leave;

  const playing = phase === 'playing' && started;
  const matchLive = playing && gameWinner === null;
  const leaveConfirm = useLeaveConfirm(matchLive, leave);
  // A lobby holds nothing worth confirming, so Back there just leaves the room.
  // Menu, ProfileGate and the loading placeholder fall through to App (home).
  useBackInterceptor(() => {
    if (leaveConfirm.dismiss()) return true;
    if (playing) {
      if (gameWinner === null) leaveConfirm.requestLeave();
      else if (seenBoard && board.open) setBoard({ of: startedAt, open: false });
      else leave();
      return true;
    }
    if (challenging && !roomCode) { leaveChallenge(); return true; }
    if (roomCode) {
      exitRoom();
      return true;
    }
    return false;
  });

  if (playing && gameWinner !== null && stats !== null) {
    const closeBoard = (): void => setBoard({ of: startedAt, open: false });
    if (seenBoard && board.open) return <FinalBoard game={game} winner={gameWinner} mySide={mySide} playerX={playerX} playerO={playerO} onBack={closeBoard} onHome={leave} />;
    return (
      <OnlineResultView
        game={game}
        winner={gameWinner}
        mySide={mySide}
        reason={terminationReason}
        playerX={playerX}
        playerO={playerO}
        stats={stats}
        saveState={saveState}
        rating={rating}
        offer={offer}
        onRematch={online.requestRematch}
        onNewRival={newRival}
        onHome={leave}
        onViewBoard={() => setBoard({ of: startedAt, open: true })}
        animate={!seenBoard}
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
          onChat={online.sendChat}
          onResign={online.sendResign}
        />
        <LeaveMatchDialog visible={leaveConfirm.open} authoritative={!!activeMatchId} onLeave={leaveConfirm.confirmLeave} onStay={leaveConfirm.stay} />
      </>
    );
  }

  if (myName === null) {
    const waiting = guest.status === 'ready' ? me : guest;
    return <ProfileGate guest={waiting === guest} failed={waiting.status === 'failed'} onRetry={waiting.retry} onBack={() => onNavigate('home')} />;
  }

  if (searching) return <QuickSearch onCancel={leave} />;

  if (roomCode && failure !== null) {
    return <LobbyFailed reason={failure} roomCode={roomCode} onRetry={online.retryConnection} onLeave={exitRoom} />;
  }

  if (autoStart || challenging) return <ChallengeWaiting onLeave={leaveChallenge} />;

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
        onLeave={exitRoom}
      />
    );
  }

  return (
    <OnlineMenu
      onCreate={(isPublic, time, rated) => void create(isPublic, time, rated)}
      onJoin={(code) => void join(code)}
      onBack={() => onNavigate('home')}
    />
  );
};
