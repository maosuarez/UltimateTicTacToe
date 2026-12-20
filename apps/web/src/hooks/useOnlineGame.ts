'use client';

// Ported from apps/desktop/src/hooks/useOnlineGame.ts. Same MQTT protocol
// (GameMsg) and room lifecycle, so a web client and desktop client can play
// each other. Navigation uses Next.js's router instead of the desktop's
// screen-name navigate() callback. Web has no matchStore (see
// apps/web/src/stores — only gameStore/network.store track match state).
import { useEffect, useRef } from 'react';
import { playMatchFound } from '@/services/audio.service';
import { wsService, WsConnectError } from '@/services/transport/ws.service';
import { supabaseService, isSupabaseConfigured } from '@/services/supabase.service';
import { MoveInbox, SeenIds, guestFromWire, ratedFromWire, TIME_PRESETS, timeControlFromWire, timeControlToWire, withoutIncrement } from '@ultimate-tricki/game-core';
import { learnHostAccount, noteRatedClaim, playersWithAccounts, verifyStoredRated } from '@/hooks/ratedCheck';
import type { TimeControl } from '@ultimate-tricki/types';
import { useNetworkStore } from '@/stores/network.store';
import i18n from '@/services/i18n';
import { formatTime } from '@/utils/format';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';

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

export function useOnlineGame(onGameStart: () => void): {
  createRoom: (playerName: string, isPublic?: boolean, hostElo?: number, timeControl?: TimeControl, rated?: boolean) => string;
  joinRoom: (code: string, playerName: string) => void;
  /** Reconnects to the same room with the same player id. Only acts on a failed connection. */
  retryConnection: () => void;
  sendReady: (ready: boolean) => void;
  sendStartGame: () => void;
  sendChat: (text: string) => void;
  sendMove: (sb: number, cell: number) => void;
  sendResign: () => void;
  cleanupRoom: () => void;
  reset: () => void;
} {
  const setStatus = useNetworkStore((s) => s.setStatus);
  const setPlayers = useNetworkStore((s) => s.setPlayers);
  const addPlayer = useNetworkStore((s) => s.addPlayer);
  const setPhase = useNetworkStore((s) => s.setPhase);
  const addChatItem = useNetworkStore((s) => s.addChatItem);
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

  // Holds the pending 30s grace-period timer started when presence reports
  // the opponent gone, and the presence channel's own unsubscribe function —
  // mirrors timeoutClaimedRef's "guard the RPC, clean up on the way out" shape.
  const abandonmentTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const presenceCleanupRef = useRef<(() => void) | null>(null);
  // A message can arrive twice while the transport swaps connections.
  const moveInboxRef = useRef(new MoveInbox());
  const seenChatRef = useRef(new SeenIds());

  const applyGameStarted = (timeControl: TimeControl): void => {
    const { myName, myPlayerId, myUserId, opponentUserId, players, mySide, isHost } = useNetworkStore.getState();
    const opponent = players.find((p) => p.playerId !== myPlayerId);
    const nameX = mySide === 'X' ? myName : opponent?.name ?? i18n.t('game.opponent');
    const nameO = mySide === 'O' ? myName : opponent?.name ?? i18n.t('game.opponent');
    setPhase('playing');
    moveInboxRef.current.reset();
    startOnlineGame(nameX, nameO, timeControl);
    playMatchFound();
    onGameStart();

    // Only the host creates the authoritative row (deterministic — avoids
    // both sides racing to call start_online_match). Requires both players
    // to be authenticated; a guest opponent means this match stays pure
    // peer-relay, same as before this feature.
    if (isHost && myUserId && opponentUserId && isSupabaseConfigured()) {
      const matchId = crypto.randomUUID();
      void supabaseService.matches
        .startOnlineMatch({
          matchId,
          opponentId: opponentUserId,
          mySide: 'X',
          myName: nameX,
          opponentName: nameO,
          timeControl,
          isRated: useNetworkStore.getState().rated,
        })
        .then(() => {
          useNetworkStore.getState().setActiveMatch(matchId, timeControl);
          // Send match_started on the room-code topic the joiner is still
          // listening to, THEN switch both sides' publish topic to one keyed
          // by the stable match id — so a client that reloads later can
          // rejoin live delivery purely from get_active_match's id (see
          // useActiveMatchGuard's resume flow).
          wsService.send({ type: 'match_started', matchId, ...timeControlToWire(timeControl), rated: useNetworkStore.getState().rated });
          wsService.joinGroup(matchId);
        })
        .catch((err: unknown) => {
          console.error('[useOnlineGame] startOnlineMatch failed:', err);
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
          addPlayer({ playerId: msg.playerId, name: msg.name, side: msg.side, isHost: true, ready: false, elo: 0, ping: 0 });
          addChatItem('system', '', Date.now(), 'sys', { key: 'lobby.sys.created', name: msg.name });
          if (msg.userId) useNetworkStore.getState().setOpponentUserId(msg.userId);
          useNetworkStore.getState().setOpponentIsGuest(guestFromWire(msg.guest));
          break;

        case 'player_joined': {
          const joiner = { playerId: msg.playerId, name: msg.name, side: 'O' as const, isHost: false, ready: false, elo: 0, ping: 0 };
          addPlayer(joiner);
          addChatItem('system', '', Date.now(), 'sys', { key: 'lobby.sys.joined', name: msg.name });
          if (msg.userId) useNetworkStore.getState().setOpponentUserId(msg.userId);
          useNetworkStore.getState().setOpponentIsGuest(guestFromWire(msg.guest));
          if (isHost) {
            useNetworkStore.getState().setOpponentAppliesIncrement(msg.appliesIncrement === true);
            const updatedPlayers = playersWithAccounts();
            wsService.send({ type: 'room_state', players: updatedPlayers, rated: useNetworkStore.getState().rated });
            const { isPublic, roomCode } = useNetworkStore.getState();
            if (isPublic && updatedPlayers.length >= 2 && roomCode) {
              void supabaseService.rooms.updateStatus(roomCode, 'playing').catch((err: unknown) => {
                console.error('[useOnlineGame] rooms.updateStatus(playing) failed:', err);
              });
              sendStartGame();
            }
          }
          break;
        }

        case 'room_state':
          useNetworkStore.getState().setFailure(null);
          setPlayers(msg.players);
          if (!isHost) {
            useNetworkStore.getState().setRated(ratedFromWire(msg.rated));
            learnHostAccount(msg.players);
          }
          addChatItem('system', '', Date.now(), 'sys', { key: 'lobby.sys.synced' });
          break;

        case 'ready':
          useNetworkStore.getState().setPlayerReady(msg.playerId, msg.ready);
          break;

        case 'game_started':
          noteRatedClaim(typeof msg.rated === 'boolean' ? msg.rated : undefined);
          useNetworkStore.getState().setFailure(null);
          useNetworkStore.getState().setTimeControl(timeControlFromWire(msg));
          applyGameStarted(timeControlFromWire(msg));
          break;

        case 'match_started':
          noteRatedClaim(typeof msg.rated === 'boolean' ? msg.rated : undefined);
          useNetworkStore.getState().setActiveMatch(msg.matchId, timeControlFromWire(msg));
          wsService.joinGroup(msg.matchId);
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
          useGameStore.getState().applyServerTermination(msg.winner, 'resignation');
          break;

        case 'timeout_forfeit':
          useGameStore.getState().applyServerTermination(msg.winner, 'timeout');
          break;

        case 'abandonment_forfeit':
          useGameStore.getState().applyServerTermination(msg.winner, 'abandonment');
          break;

        case 'chat':
          if (seenChatRef.current.isNew(msg.id)) addChatItem(msg.from, msg.text, Date.now());
          break;
      }
    });

    const unsubStatus = wsService.onStatus(setStatus);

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

    const clearPendingAbandonmentTimer = (): void => {
      if (abandonmentTimerRef.current !== null) {
        clearTimeout(abandonmentTimerRef.current);
        abandonmentTimerRef.current = null;
      }
    };

    const onOpponentLeave = (): void => {
      clearPendingAbandonmentTimer();
      abandonmentTimerRef.current = setTimeout(() => {
        abandonmentTimerRef.current = null;
        supabaseService.matches
          .claimOnlineAbandonment(activeMatchId)
          .then((result) => {
            useGameStore.getState().applyServerTermination(result.winner, 'abandonment');
            wsService.send({ type: 'abandonment_forfeit', winner: result.winner });
          })
          .catch((err: unknown) => {
            console.warn('[useOnlineGame] claimOnlineAbandonment:', err);
          });
      }, 30_000);
    };

    const onOpponentReturn = (): void => {
      clearPendingAbandonmentTimer();
    };

    presenceCleanupRef.current = supabaseService.matches.watchPresence(activeMatchId, myUserId, onOpponentLeave, onOpponentReturn);

    return () => {
      clearPendingAbandonmentTimer();
      presenceCleanupRef.current?.();
      presenceCleanupRef.current = null;
    };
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
      wsService.send(isHost ? { type: 'host_joined', side: 'X', ...me } : { type: 'player_joined', ...me, appliesIncrement: true });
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

  const sendChat = (text: string): void => {
    const { myName } = useNetworkStore.getState();
    const t = nowTime();
    useNetworkStore.getState().sendChat(text);
    wsService.send({ type: 'chat', from: myName, text, t, id: crypto.randomUUID() });
  };

  const sendMove = (sb: number, cell: number): void => {
    wsService.send({ type: 'move', sb, cell, n: useGameStore.getState().game.history.length });

    const { activeMatchId, clockSync } = useNetworkStore.getState();
    if (!activeMatchId) return;

    const moveNumber = (clockSync?.moveCount ?? 0) + 1;
    supabaseService.matches
      .submitOnlineMove(activeMatchId, moveNumber, sb, cell)
      .then((result) => {
        if (!result.ok) return; // ignored/stale — the ledger already has this move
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

  const sendResign = (): void => {
    const { activeMatchId, mySide } = useNetworkStore.getState();
    if (!mySide) return;

    if (!activeMatchId) {
      // Non-authoritative match (guest opponent) — resolve locally only,
      // same information the server would have returned had it been reachable.
      const winner = mySide === 'X' ? 'O' : 'X';
      useGameStore.getState().applyServerTermination(winner, 'resignation');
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

  const cleanupRoom = (): void => {
    const { roomCode, isHost } = useNetworkStore.getState();
    if (isHost && roomCode && isSupabaseConfigured()) {
      void supabaseService.rooms.delete(roomCode).catch((err) => {
        console.warn('[Supabase] cleanupRoom failed:', err);
      });
    }
  };

  const reset = (): void => {
    wsService.disconnect();
    useNetworkStore.getState().reset();
  };

  return { createRoom, joinRoom, retryConnection, sendReady, sendStartGame, sendChat, sendMove, sendResign, cleanupRoom, reset };
}
