// Ported from apps/web/src/hooks/useOnlineGame.ts. Same Web PubSub protocol
// (GameMsg) and room lifecycle, so a mobile client can play a web or desktop
// client (mobile-native spec: "Multiplayer and Cloud Sync Parity"). Navigation
// is handled by the caller via the onGameStart callback, same pattern as web.
import { useEffect } from 'react';
import { wsService } from '../services/transport/ws.service';
import { supabaseService, isSupabaseConfigured, newId } from '../services/supabase.service';
import { useNetworkStore } from '../stores/network.store';
import { useGameStore } from '../stores/gameStore';

function nowTime(): string {
  return new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });
}

export function useOnlineGame(onGameStart: () => void): {
  createRoom: (playerName: string, isPublic?: boolean, hostElo?: number) => string;
  joinRoom: (code: string, playerName: string) => void;
  sendReady: (ready: boolean) => void;
  sendStartGame: () => void;
  sendChat: (text: string) => void;
  sendMove: (sb: number, cell: number) => void;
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

  // The transport filters out a client's own broadcast messages (no self-echo),
  // so the host must apply 'game_started' locally too when it triggers the
  // broadcast — otherwise the host's own screen never transitions.
  const applyGameStarted = (): void => {
    const { myName, myPlayerId, players, mySide } = useNetworkStore.getState();
    const opponent = players.find((p) => p.playerId !== myPlayerId);
    const nameX = mySide === 'X' ? myName : opponent?.name ?? 'Opponent';
    const nameO = mySide === 'O' ? myName : opponent?.name ?? 'Opponent';
    setPhase('playing');
    startOnlineGame(nameX, nameO);
    onGameStart();
  };

  useEffect(() => {
    const unsubMsg = wsService.onMessage((msg) => {
      const { isHost, players } = useNetworkStore.getState();

      switch (msg.type) {
        case 'host_joined':
          addPlayer({ playerId: msg.playerId, name: msg.name, side: msg.side, isHost: true, ready: false, elo: 0, ping: 0 });
          addChatItem('system', `${msg.name} created the room`, nowTime(), 'sys');
          break;

        case 'player_joined': {
          const joiner = { playerId: msg.playerId, name: msg.name, side: 'O' as const, isHost: false, ready: false, elo: 0, ping: 0 };
          addPlayer(joiner);
          addChatItem('system', `${msg.name} joined`, nowTime(), 'sys');
          if (isHost) {
            const updatedPlayers = [...players, joiner];
            wsService.send({ type: 'room_state', players: updatedPlayers });
            const { isPublic, roomCode } = useNetworkStore.getState();
            if (isPublic && updatedPlayers.length >= 2 && roomCode) {
              void supabaseService.rooms.updateStatus(roomCode, 'playing').catch(() => {});
              wsService.send({ type: 'game_started' });
              applyGameStarted();
            }
          }
          break;
        }

        case 'room_state':
          setPlayers(msg.players);
          addChatItem('system', 'Room synced', nowTime(), 'sys');
          break;

        case 'ready':
          useNetworkStore.getState().setPlayerReady(msg.playerId, msg.ready);
          break;

        case 'game_started':
          applyGameStarted();
          break;

        case 'move':
          applyRemoteMove(msg.sb, msg.cell);
          break;

        case 'chat':
          addChatItem(msg.from, msg.text, msg.t);
          break;
      }
    });

    const unsubStatus = wsService.onStatus((s) => {
      if (s === 'connected') setStatus('connected');
      else if (s === 'disconnected') setStatus('disconnected');
      else setStatus('error');
    });

    return () => {
      unsubMsg();
      unsubStatus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createRoom = (playerName: string, isPublic = false, hostElo = 0): string => {
    // A dedicated connection id, not the display name, so the self-echo
    // filter in ws.service doesn't drop a real opponent's messages when
    // both players share a name (e.g. the "Player" default). Reused below
    // as the application-level playerId for room identity.
    const playerId = newId();
    const code = useNetworkStore.getState().createRoom(playerName, playerId, isPublic, hostElo);
    void (async () => {
      try {
        await wsService.connect(playerId);
        wsService.joinGroup(code);
        wsService.send({ type: 'host_joined', name: playerName, playerId, side: 'X' });
        if (isPublic && isSupabaseConfigured()) {
          await supabaseService.rooms.create({ code, hostName: playerName, hostElo, timeControl: 'blitz', isPublic: true });
        }
      } catch (err) {
        console.error('[WS] createRoom failed:', err);
        useNetworkStore.getState().setStatus('error');
      }
    })();
    return code;
  };

  const joinRoom = (code: string, playerName: string): void => {
    const playerId = newId();
    useNetworkStore.getState().joinRoom(code, playerName, playerId);
    void (async () => {
      try {
        await wsService.connect(playerId);
        wsService.joinGroup(code);
        wsService.send({ type: 'player_joined', name: playerName, playerId });
      } catch (err) {
        console.error('[WS] joinRoom failed:', err);
        useNetworkStore.getState().setStatus('error');
      }
    })();
  };

  const sendChat = (text: string): void => {
    const { myName } = useNetworkStore.getState();
    const t = nowTime();
    useNetworkStore.getState().sendChat(text);
    wsService.send({ type: 'chat', from: myName, text, t });
  };

  const sendMove = (sb: number, cell: number): void => {
    wsService.send({ type: 'move', sb, cell });
  };

  const sendReady = (ready: boolean): void => {
    const { myName, myPlayerId } = useNetworkStore.getState();
    useNetworkStore.getState().setPlayerReady(myPlayerId, ready);
    wsService.send({ type: 'ready', name: myName, playerId: myPlayerId, ready });
  };

  const sendStartGame = (): void => {
    wsService.send({ type: 'game_started' });
    applyGameStarted();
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

  return { createRoom, joinRoom, sendReady, sendStartGame, sendChat, sendMove, cleanupRoom, reset };
}
