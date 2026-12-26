'use client';

// Ported from apps/desktop/src/hooks/useOnlineGame.ts. Same MQTT protocol
// (GameMsg) and room lifecycle, so a web client and desktop client can play
// each other. Navigation uses Next.js's router instead of the desktop's
// screen-name navigate() callback. Web has no matchStore (see
// apps/web/src/stores — only gameStore/network.store track match state).
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { playMatchFound } from '@/services/audio.service';
import { wsService, WsConnectError } from '@/services/transport/ws.service';
import { supabaseService, isSupabaseConfigured } from '@/services/supabase.service';
import { MoveInbox, SeenIds, guestFromWire, ratedFromWire, TIME_PRESETS, timeControlFromWire, timeControlToWire, withoutIncrement, canAskRematch, rematchPhase, startWhenFree, guardMatchPresence, answerSession, isAlreadyPlaying, isSameAccount, submitMoveInOrder, drawHostSide, otherSide, type ChatCode, type SessionMsg } from '@ultimate-tricki/game-core';
import { learnHostAccount, noteRatedClaim, playersWithAccounts, verifyStoredRated } from '@/hooks/ratedCheck';
import type { TimeControl } from '@ultimate-tricki/types';
import { useNetworkStore } from '@/stores/network.store';
import { useOpeningStore } from '@/stores/opening.store';
import i18n from '@/services/i18n';
import { formatTime } from '@/utils/format';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import { useLiveMatchStore } from '@/stores/liveMatch.store';

/** How long a joiner waits for the host to answer. */
export const JOIN_REPLY_TIMEOUT_MS = 10_000;

/** Wire timestamp of a chat message; receivers show their own arrival time in their language. */
function nowTime(): string {
  return formatTime(Date.now(), i18n.language);
}

/**
 * The room's time control as both sides can honor it. In a relayed match each
 * client runs its own clocks, so the increment is dropped when the joiner's
 * version doesn't know it; in an authoritative match the server adds it.
 */
function agreedTimeControl(): TimeControl {
  const { timeControl, myUserId, opponentUserId, opponentAppliesIncrement } = useNetworkStore.getState();
  const authoritative = myUserId !== null && opponentUserId !== null && isSupabaseConfigured();
  return authoritative || opponentAppliesIncrement ? timeControl : withoutIncrement(timeControl);
}

/** The rival's name as the room or the match knows it; the one inside a chat message could be anything. */
function rivalName(): string {
  const { players, myPlayerId, mySide } = useNetworkStore.getState();
  const { playerX, playerO } = useGameStore.getState();
  return players.find((p) => p.playerId !== myPlayerId)?.name ?? (mySide === 'X' ? playerO : playerX);
}

export function useOnlineGame(onGameStart: () => void): {
  createRoom: (playerName: string, isPublic?: boolean, hostElo?: number, timeControl?: TimeControl, rated?: boolean) => string;
  joinRoom: (code: string, playerName: string) => void;
  /** Reconnects to the same room with the same player id. Only acts on a failed connection. */
  retryConnection: () => void;
  sendReady: (ready: boolean) => void;
  sendStartGame: () => void;
  sendChat: (code: ChatCode) => void;
  sendMove: (sb: number, cell: number) => void;
  sendResign: () => void;
  requestRematch: () => void;
  cleanupRoom: () => void;
  reset: () => void;
} {
  const router = useRouter();
  const setStatus = useNetworkStore((s) => s.setStatus);
  const setPlayers = useNetworkStore((s) => s.setPlayers);
  const addPlayer = useNetworkStore((s) => s.addPlayer);
  const setPhase = useNetworkStore((s) => s.setPhase);
  const addChatNotice = useNetworkStore((s) => s.addChatNotice);
  const startOnlineGame = useGameStore((s) => s.startOnlineGame);
  const applyRemoteMove = useGameStore((s) => s.applyRemoteMove);

  // Guards the timeout-claim RPC so a single expired clock only triggers one
  // claim_online_timeout call, no matter how many ticks land at 0 remaining.
  const timeoutClaimedRef = useRef(false);
  const timeX = useGameStore((s) => s.timeX);
  const timeO = useGameStore((s) => s.timeO);
  const gameWinner = useGameStore((s) => s.gameWinner);
  const gameTurn = useGameStore((s) => s.game.turn);
  const mode = useGameStore((s) => s.mode);
  const activeMatchId = useNetworkStore((s) => s.activeMatchId);

  // A message can arrive twice while the transport swaps connections.
  const moveInboxRef = useRef(new MoveInbox());
  const seenRef = useRef(new SeenIds());

  /** Leaves the room for a reason another try cannot change; a match on screen goes back to the lobby, which says it. */
  const refuseRoom = (reason: 'self' | 'busy'): void => {
    const wasPlaying = useNetworkStore.getState().phase === 'playing';
    wsService.disconnect(true);
    useNetworkStore.getState().setFailure(reason);
    if (reason === 'busy') void useLiveMatchStore.getState().refresh();
    if (!wasPlaying) return;
    setPhase('lobby');
    useGameStore.getState().resetGame();
    router.push('/lobby');
  };

  /** The account goes on with this match on another device: nothing is claimed or sent from here any more. */
  const leaveToOtherDevice = (): void => {
    wsService.disconnect();
    useNetworkStore.getState().reset();
    useGameStore.getState().resetGame();
    useLiveMatchStore.getState().forget();
    void useLiveMatchStore.getState().refresh();
    router.push('/');
  };

  const mySession = (): SessionMsg | null => {
    const { myUserId, activeMatchId: id, playingSince } = useNetworkStore.getState();
    return myUserId === null || id === null ? null : { type: 'session', userId: myUserId, since: playingSince };
  };

  const applyGameStarted = (timeControl: TimeControl, rematch = false): void => {
    const previous = useNetworkStore.getState();
    // A resumed match has no host, but always an X.
    const startsIt = rematch ? previous.mySide === 'X' : previous.isHost;
    const rival = rematch ? rivalName() : null;
    previous.beginMatch(rematch);
    const { myName, myPlayerId, myUserId, opponentUserId, players, mySide } = useNetworkStore.getState();
    const opponentName = rival ?? players.find((p) => p.playerId !== myPlayerId)?.name ?? i18n.t('game.opponent');
    const nameX = mySide === 'X' ? myName : opponentName;
    const nameO = mySide === 'O' ? myName : opponentName;
    if (mySide) useOpeningStore.getState().count('online', mySide);
    setPhase('playing');
    moveInboxRef.current.reset();
    startOnlineGame(nameX, nameO, timeControl);
    playMatchFound();
    onGameStart();

    // Only one side creates the authoritative row (deterministic — avoids
    // both sides racing to call start_online_match). Requires both players
    // to be authenticated; a guest opponent means this match stays pure
    // peer-relay, same as before this feature.
    if (startsIt && mySide && myUserId && opponentUserId && isSupabaseConfigured()) {
      const matchId = crypto.randomUUID();
      const start = (): Promise<void> => supabaseService.matches.startOnlineMatch({
        matchId,
        opponentId: opponentUserId,
        mySide,
        myName,
        opponentName,
        timeControl,
        isRated: useNetworkStore.getState().rated,
      });
      void startWhenFree(start, () => useGameStore.getState().game.history.length === 0)
        .then(() => {
          useNetworkStore.getState().setActiveMatch(matchId, timeControl);
          // Send match_started on the room-code topic the joiner is still
          // listening to, THEN switch both sides' publish topic to one keyed
          // by the stable match id — so a client that reloads later can
          // rejoin live delivery purely from get_active_match's id (see
          // useActiveMatchGuard's resume flow).
          wsService.send({ type: 'match_started', matchId, ...timeControlToWire(timeControl), rated: useNetworkStore.getState().rated });
          wsService.joinGroup(matchId);
          storeEarlyMoves();
        })
        .catch((err: unknown) => {
          console.error('[useOnlineGame] startOnlineMatch failed:', err);
          if (useNetworkStore.getState().myPlayerId !== myPlayerId) return;
          // Right after a match its row may still be closing, so a rematch goes on relayed.
          if (!rematch && isAlreadyPlaying(err)) {
            wsService.send({ type: 'room_refused', reason: 'busy' });
            refuseRoom('busy');
            return;
          }
          // The match goes on relayed, where an older joiner adds no increment.
          if (!useNetworkStore.getState().opponentAppliesIncrement) {
            useGameStore.setState({ timeControl: withoutIncrement(timeControl) });
          }
        });
    }
  };

  useEffect(() => {
    const unsubMsg = wsService.onMessage((msg) => {
      const { isHost } = useNetworkStore.getState();

      switch (msg.type) {
        case 'host_joined':
          if (isSameAccount(msg.userId, useNetworkStore.getState().myUserId)) { refuseRoom('self'); break; }
          addPlayer({ playerId: msg.playerId, name: msg.name, side: null, isHost: true, ready: false, elo: 0, ping: 0 });
          addChatNotice({ key: 'lobby.sys.created', name: msg.name });
          if (msg.userId) useNetworkStore.getState().setOpponentUserId(msg.userId);
          useNetworkStore.getState().setOpponentIsGuest(guestFromWire(msg.guest));
          break;

        case 'player_joined': {
          if (isSameAccount(msg.userId, useNetworkStore.getState().myUserId)) {
            if (isHost) wsService.send({ type: 'room_refused', reason: 'self', playerId: msg.playerId });
            break;
          }
          const { mySide: hostSide, players: present, phase } = useNetworkStore.getState();
          const isNew = !present.some((p) => p.playerId === msg.playerId);
          const joiner = { playerId: msg.playerId, name: msg.name, side: hostSide && otherSide(hostSide), isHost: false, ready: false, elo: 0, ping: 0 };
          addPlayer(joiner);
          addChatNotice({ key: 'lobby.sys.joined', name: msg.name });
          if (msg.userId) useNetworkStore.getState().setOpponentUserId(msg.userId);
          useNetworkStore.getState().setOpponentIsGuest(guestFromWire(msg.guest));
          if (isHost) {
            useNetworkStore.getState().setOpponentAppliesIncrement(msg.appliesIncrement === true);
            // Drawn once per rival, before room_state tells them their side.
            if (isNew && phase === 'lobby') {
              useNetworkStore.getState().assignSides(drawHostSide(useOpeningStore.getState().online, msg.openingBalance));
            }
            const updatedPlayers = playersWithAccounts();
            wsService.send({ type: 'room_state', players: updatedPlayers, rated: useNetworkStore.getState().rated });
            const { isPublic, autoStart, roomCode } = useNetworkStore.getState();
            if ((isPublic || autoStart) && updatedPlayers.length >= 2 && roomCode) {
              if (isPublic) void supabaseService.rooms.updateStatus(roomCode, 'playing').catch((err: unknown) => {
                console.error('[useOnlineGame] rooms.updateStatus(playing) failed:', err);
              });
              sendStartGame();
            }
          }
          break;
        }

        case 'room_refused': {
          const { myPlayerId, activeMatchId: started } = useNetworkStore.getState();
          if (started !== null || (msg.playerId !== undefined && msg.playerId !== myPlayerId)) break;
          refuseRoom(msg.reason === 'self' ? 'self' : 'busy');
          break;
        }

        case 'session': {
          const { myUserId, playingSince, activeMatchId: playing } = useNetworkStore.getState();
          if (playing === null) break;
          const answer = answerSession(msg, { userId: myUserId, since: playingSince });
          if (answer === 'yield') leaveToOtherDevice();
          const claim = answer === 'claim' ? mySession() : null;
          if (claim) wsService.send(claim);
          break;
        }

        case 'room_state':
          // An older host does not refuse its own account.
          if (!isHost && isSameAccount(msg.players.find((p) => p.isHost)?.userId, useNetworkStore.getState().myUserId)) { refuseRoom('self'); break; }
          useNetworkStore.getState().setFailure(null);
          setPlayers(msg.players);
          // The host draws the sides. An older one always sends O for the joiner.
          if (!isHost && useNetworkStore.getState().phase === 'lobby') {
            const mine = msg.players.find((p) => p.playerId === useNetworkStore.getState().myPlayerId);
            useNetworkStore.getState().assignSides(mine?.side === 'X' ? 'X' : 'O');
          }
          if (!isHost) {
            useNetworkStore.getState().setRated(ratedFromWire(msg.rated));
            learnHostAccount(msg.players);
          }
          addChatNotice({ key: 'lobby.sys.synced' });
          break;

        case 'ready':
          useNetworkStore.getState().setPlayerReady(msg.playerId, msg.ready);
          break;

        case 'game_started':
          if (!seenRef.current.isNew(msg.id)) break;
          // Nobody is taken out of a result without having asked for another match.
          if (msg.rematch && useNetworkStore.getState().rematchAskedAt === null) break;
          noteRatedClaim(typeof msg.rated === 'boolean' ? msg.rated : undefined);
          useNetworkStore.getState().setFailure(null);
          useNetworkStore.getState().setTimeControl(timeControlFromWire(msg));
          applyGameStarted(timeControlFromWire(msg), msg.rematch === true);
          break;

        case 'rematch':
          if (!seenRef.current.isNew(msg.id)) break;
          useNetworkStore.getState().setRivalRematch(msg.want ? 'asked' : 'left');
          startRematchIfAgreed();
          break;

        case 'match_started':
          if (!seenRef.current.isNew(msg.matchId)) break;
          noteRatedClaim(typeof msg.rated === 'boolean' ? msg.rated : undefined);
          useNetworkStore.getState().setActiveMatch(msg.matchId, timeControlFromWire(msg));
          wsService.joinGroup(msg.matchId);
          storeEarlyMoves();
          void verifyStoredRated(msg.matchId);
          break;

        case 'move':
          for (const m of moveInboxRef.current.accept(useGameStore.getState().game.history.length, msg)) applyRemoteMove(m.sb, m.cell);
          break;

        case 'clock_sync':
          useNetworkStore.getState().applyClockSync({
            moveCount: msg.moveCount,
            nextTurn: msg.nextTurn,
            timeRemainingX: msg.timeRemainingX,
            timeRemainingO: msg.timeRemainingO,
          });
          break;

        case 'player_resigned':
          // Only the player who sends it can lose by it.
          if (msg.winner !== useNetworkStore.getState().mySide) break;
          useGameStore.getState().applyServerTermination(msg.winner, 'resignation');
          break;

        case 'timeout_forfeit':
          useGameStore.getState().applyServerTermination(msg.winner, 'timeout');
          break;

        case 'abandonment_forfeit':
          useGameStore.getState().applyServerTermination(msg.winner, 'abandonment');
          break;

        case 'chat':
          if (seenRef.current.isNew(msg.id)) useNetworkStore.getState().receiveChat(rivalName(), msg.code);
          break;
      }
    });

    // The page of the match was closed for a while and heard nothing meanwhile.
    const returning = mySession();
    if (returning) wsService.send(returning);

    const unsubStatus = wsService.onStatus((s) => {
      setStatus(s);
      // Back from a cut: another device of this account may have the match now.
      const session = s === 'connected' ? mySession() : null;
      if (session) wsService.send(session);
    });

    return () => {
      unsubMsg();
      unsubStatus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nobody owns a room code, so an unknown one looks like a silent host. The
  // wait is derived from the store because the page that called joinRoom
  // unmounts right away: whichever page is mounted runs the timer.
  const awaitingHost = useNetworkStore(
    (s) => s.roomCode !== null && !s.isHost && s.phase === 'lobby' && s.players.length === 0
      && s.status === 'connected' && s.failure === null,
  );
  useEffect(() => {
    if (!awaitingHost) return;
    const timer = setTimeout(() => useNetworkStore.getState().setFailure('no_host'), JOIN_REPLY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [awaitingHost]);

  // Claims a timeout the instant the active player's displayed clock hits 0,
  // instead of declaring a winner locally — the server has the final say
  // (claim_online_timeout re-measures elapsed time itself and can reject a
  // premature claim). Runs for both players; whichever call lands first wins,
  // the other's MATCH_FINISHED/TIME_NOT_EXPIRED response is a harmless no-op.
  useEffect(() => {
    if (mode !== 'online') return;
    if (gameWinner !== null) return;
    const { activeMatchId } = useNetworkStore.getState();
    if (!activeMatchId) return;

    const activeTimeRemaining = gameTurn === 'X' ? timeX : timeO;
    if (activeTimeRemaining > 0) {
      timeoutClaimedRef.current = false;
      return;
    }
    if (timeoutClaimedRef.current) return;
    timeoutClaimedRef.current = true;

    supabaseService.matches
      .claimOnlineTimeout(activeMatchId)
      .then((result) => {
        useGameStore.getState().applyServerTermination(result.winner, 'timeout');
        wsService.send({ type: 'timeout_forfeit', winner: result.winner });
      })
      .catch((err: unknown) => {
        console.warn('[useOnlineGame] claimOnlineTimeout:', err);
      });
  }, [mode, gameWinner, gameTurn, timeX, timeO]);

  // Watches Supabase Realtime Presence on this match's own channel to detect
  // an opponent disconnect — separate from the MQTT relay (wsService), which
  // carries moves/chat but has no reliable presence semantics. Keyed on
  // activeMatchId alone (not gameWinner/mode) so it also picks up a match
  // resumed after a reload: useActiveMatchGuard's rehydrateFromSnapshot calls
  // attachActiveMatch before useOnlineGame's effects run, so activeMatchId is
  // already non-null on this hook's first render in that case — an effect
  // keyed on its value (not just its transitions) still fires then.
  useEffect(() => {
    if (!activeMatchId) return;
    const { myUserId } = useNetworkStore.getState();
    if (!myUserId) return;

    return guardMatchPresence({
      watch: (onLeave, onReturn) => supabaseService.matches.watchPresence(activeMatchId, myUserId, onLeave, onReturn),
      touch: () => supabaseService.matches.touchOnlineMatch(activeMatchId),
      claim: () => supabaseService.matches.claimOnlineAbandonment(activeMatchId),
      isOver: () => useGameStore.getState().gameWinner !== null,
      onAway: useNetworkStore.getState().setOpponentAway,
      onClaimed: (result) => {
        useGameStore.getState().applyServerTermination(result.winner, 'abandonment');
        wsService.send({ type: 'abandonment_forfeit', winner: result.winner });
      },
    });
  }, [activeMatchId]);

  const publishRoom = async (): Promise<void> => {
    const { roomCode, isPublic, myUserId, myName, myPlayerId, timeControl, players } = useNetworkStore.getState();
    if (!roomCode || !isSupabaseConfigured()) return;
    const hostElo = players.find((p) => p.playerId === myPlayerId)?.elo ?? 0;
    try {
      if (myUserId) await supabaseService.rooms.deleteAllWaitingForHost(myUserId);
      // The host may have left in the meantime; don't list an abandoned room.
      if (!isPublic || useNetworkStore.getState().roomCode !== roomCode) return;
      await supabaseService.rooms.create({ code: roomCode, hostName: myName, hostElo, timeControl, isPublic: true, hostId: myUserId });
    } catch (err) {
      console.error('[useOnlineGame] publishing the room failed:', err);
      if (isPublic && useNetworkStore.getState().roomCode === roomCode) useNetworkStore.getState().setListingFailed(true);
    }
  };

  /** Connects to the store's current room and announces this player. Shared by create, join and retry. */
  const openConnection = (): void => {
    const { roomCode, isHost, myName, myPlayerId, myUserId, myIsGuest } = useNetworkStore.getState();
    if (!roomCode) return;
    const isCurrent = (): boolean => useNetworkStore.getState().myPlayerId === myPlayerId;
    void (async () => {
      try {
        await wsService.connect(myPlayerId, roomCode);
      } catch (err) {
        console.error('[WS] room connection failed:', err);
        if (!isCurrent()) return;
        wsService.disconnect();
        useNetworkStore.getState().setFailure(err instanceof WsConnectError ? err.reason : 'broker');
        return;
      }
      if (!isCurrent()) return;
      // The 'connected' event can fire between two pages, with no hook mounted to hear it.
      setStatus('connected');
      const me = { name: myName, playerId: myPlayerId, userId: myUserId ?? undefined, guest: myIsGuest || undefined };
      // `side` is what older versions expect; the real one is drawn when the rival joins.
      wsService.send(isHost
        ? { type: 'host_joined', side: 'X', ...me }
        : { type: 'player_joined', ...me, appliesIncrement: true, openingBalance: useOpeningStore.getState().online });
      if (isHost) await publishRoom();
    })();
  };

  const retryConnection = (): void => {
    const { failure, beginRetry } = useNetworkStore.getState();
    if (failure === null) return;
    beginRetry();
    openConnection();
  };

  const createRoom = (playerName: string, isPublic = false, hostElo = 0, timeControl: TimeControl = TIME_PRESETS.blitz, rated = true): string => {
    // A dedicated connection id, not the display name, so the self-echo
    // filter in ws.service doesn't drop a real opponent's messages when
    // both players share a name (e.g. the "Player" default). Reused below
    // as the application-level playerId for room identity.
    const playerId = crypto.randomUUID();
    const code = useNetworkStore.getState().createRoom(playerName, playerId, isPublic, hostElo, timeControl, rated);
    const { session } = useUserStore.getState();
    if (session) {
      useNetworkStore.getState().setMyUserId(session.userId);
      useNetworkStore.getState().setMyIsGuest(session.isAnonymous);
    }
    openConnection();
    return code;
  };

  const joinRoom = (code: string, playerName: string): void => {
    const playerId = crypto.randomUUID();
    useNetworkStore.getState().joinRoom(code, playerName, playerId);
    const { session } = useUserStore.getState();
    if (session) {
      useNetworkStore.getState().setMyUserId(session.userId);
      useNetworkStore.getState().setMyIsGuest(session.isAnonymous);
    }
    openConnection();
  };

  const sendChat = (code: ChatCode): void => {
    if (!useNetworkStore.getState().sendChat(code)) return;
    const { myName } = useNetworkStore.getState();
    const t = nowTime();
    wsService.send({ type: 'chat', from: myName, text: '', code, t, id: crypto.randomUUID() });
  };

  /** Stores my move on the server, when the match is kept there. */
  const storeMove = (moveNumber: number, sb: number, cell: number): void => {
    const { activeMatchId } = useNetworkStore.getState();
    if (!activeMatchId) return;

    submitMoveInOrder({
      moveNumber,
      storedMoves: () => {
        const net = useNetworkStore.getState();
        // Out of the match there is no more news to wait for.
        return net.activeMatchId === activeMatchId ? net.clockSync?.moveCount ?? 0 : Infinity;
      },
      submit: () => supabaseService.matches.submitOnlineMove(activeMatchId, moveNumber, sb, cell),
    })
      .then((result) => {
        // Stored late: this device may be in another match, or in none, by now.
        if (result === null || useNetworkStore.getState().activeMatchId !== activeMatchId) return;
        useNetworkStore.getState().applyClockSync({
          moveCount: result.moveCount,
          nextTurn: result.nextTurn,
          timeRemainingX: result.timeRemainingX,
          timeRemainingO: result.timeRemainingO,
        });
        wsService.send({
          type: 'clock_sync',
          moveCount: result.moveCount,
          nextTurn: result.nextTurn,
          timeRemainingX: result.timeRemainingX,
          timeRemainingO: result.timeRemainingO,
          lastTurnStartedAt: new Date().toISOString(),
        });
        if (result.gameOver) {
          useNetworkStore.getState().clearActiveMatch();
        }
      })
      .catch((err: unknown) => {
        console.error('[useOnlineGame] submitOnlineMove rejected:', err);
      });
  };

  /** Moves I made while the match was still being created on the server: without them it could not follow the rest. */
  const storeEarlyMoves = (): void => {
    const { mySide } = useNetworkStore.getState();
    useGameStore.getState().game.history.forEach((m, i) => { if (m.by === mySide) storeMove(i + 1, m.sb, m.cell); });
  };

  const sendMove = (sb: number, cell: number): void => {
    // The board already has the move, so its length is the move's number.
    const moveNumber = useGameStore.getState().game.history.length;
    wsService.send({ type: 'move', sb, cell, n: moveNumber });
    storeMove(moveNumber, sb, cell);
  };

  const sendResign = (): void => {
    const { activeMatchId, mySide } = useNetworkStore.getState();
    if (!mySide) return;

    if (!activeMatchId) {
      // Non-authoritative match (guest opponent): nobody else tells the rival.
      const winner = mySide === 'X' ? 'O' : 'X';
      useGameStore.getState().applyServerTermination(winner, 'resignation');
      wsService.send({ type: 'player_resigned', winner });
      return;
    }

    supabaseService.matches
      .resignOnlineMatch(activeMatchId)
      .then((result) => {
        useGameStore.getState().applyServerTermination(result.winner, 'resignation');
        useNetworkStore.getState().clearActiveMatch();
        wsService.send({ type: 'player_resigned', winner: result.winner });
      })
      .catch((err: unknown) => {
        console.error('[useOnlineGame] resignOnlineMatch failed:', err);
        const winner = mySide === 'X' ? 'O' : 'X';
        useGameStore.getState().applyServerTermination(winner, 'resignation');
      });
  };

  const sendReady = (ready: boolean): void => {
    const { myName, myPlayerId } = useNetworkStore.getState();
    useNetworkStore.getState().setPlayerReady(myPlayerId, ready);
    wsService.send({ type: 'ready', name: myName, playerId: myPlayerId, ready });
  };

  const sendStartGame = (): void => {
    const timeControl = agreedTimeControl();
    wsService.send({ type: 'game_started', ...timeControlToWire(timeControl), rated: useNetworkStore.getState().rated });
    applyGameStarted(timeControl);
  };

  /** Both asked: the player who had X starts the next match, as it was agreed for the last one. */
  const startRematchIfAgreed = (): void => {
    const { mySide, rematchAskedAt, rivalRematch, rated } = useNetworkStore.getState();
    const { gameWinner: endedWith, timeControl } = useGameStore.getState();
    if (mySide !== 'X' || endedWith === null || rematchAskedAt === null || rivalRematch !== 'asked') return;
    wsService.send({ type: 'game_started', rematch: true, id: crypto.randomUUID(), ...timeControlToWire(timeControl), rated });
    applyGameStarted(timeControl, true);
  };

  /** Asks the rival for another match, or accepts theirs. */
  const requestRematch = (): void => {
    const { rematchAskedAt, rematchSilent, rivalRematch, askRematch } = useNetworkStore.getState();
    if (useGameStore.getState().gameWinner === null) return;
    if (!canAskRematch(rematchPhase({ asked: rematchAskedAt !== null, silent: rematchSilent, rival: rivalRematch }))) return;
    askRematch();
    wsService.send({ type: 'rematch', want: true, id: crypto.randomUUID() });
    startRematchIfAgreed();
  };

  const cleanupRoom = (): void => {
    const { roomCode, isHost } = useNetworkStore.getState();
    if (isHost && roomCode && isSupabaseConfigured()) {
      void supabaseService.rooms.delete(roomCode).catch((err) => {
        console.warn('[Supabase] cleanupRoom failed:', err);
      });
    }
  };

  const reset = (): void => {
    // The rival may be waiting for a rematch.
    const finished = useNetworkStore.getState().phase === 'playing' && useGameStore.getState().gameWinner !== null;
    if (finished) wsService.send({ type: 'rematch', want: false, id: crypto.randomUUID() });
    wsService.disconnect(finished);
    useNetworkStore.getState().reset();
  };

  return { createRoom, joinRoom, retryConnection, sendReady, sendStartGame, sendChat, sendMove, sendResign, requestRematch, cleanupRoom, reset };
}
