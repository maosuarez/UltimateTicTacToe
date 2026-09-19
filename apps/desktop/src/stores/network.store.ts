import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { ConnectionStatus, GamePhase, RoomPlayer } from '@/types/network.types';
import type { Player } from '@ultimate-tricki/types';
import type { ClockSync } from '@ultimate-tricki/game-core';

export type { ClockSync };

function generateCode(): string {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = () => c[Math.floor(Math.random() * c.length)];
  return `${r()}${r()}${r()}-${r()}${r()}${r()}`;
}

function nowTime(): string {
  return new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
}

export interface ChatItem {
  from: string;
  text: string;
  t: string;
  kind: 'msg' | 'sys';
}

interface NetworkStore {
  status: ConnectionStatus;
  roomCode: string | null;
  mySide: Player | null;
  myName: string;
  myPlayerId: string;
  isHost: boolean;
  isPublic: boolean;
  /** Seconds each side starts with. Known at createRoom time for the host; the joiner learns it from the 'game_started' message (see useOnlineGame). */
  timeControlSeconds: number;
  players: RoomPlayer[];
  phase: GamePhase;
  chatItems: ChatItem[];
  pendingRemoteMove: { sb: number; cell: number } | null;

  // Server-authoritative match state (see design.md's RPC-authoritative /
  // MQTT-instant-delivery decision). `activeMatchId` is null whenever either
  // side is a guest — the match then stays pure peer-relay, unchanged from
  // before this feature.
  myUserId: string | null;
  opponentUserId: string | null;
  activeMatchId: string | null;
  clockSync: ClockSync | null;
  /** True once this room ever became an authoritative match — unlike activeMatchId, not cleared when the match ends, only by reset(). Lets late effects (e.g. GamePage's legacy save-on-end path) tell a just-finished authoritative match apart from a non-authoritative (guest) one after clearActiveMatch() has already run. */
  wasAuthoritative: boolean;

  // Internal setters (used by useOnlineGame hook)
  setStatus: (status: ConnectionStatus) => void;
  setPlayers: (players: RoomPlayer[]) => void;
  addPlayer: (player: RoomPlayer) => void;
  setPlayerReady: (playerId: string, ready: boolean) => void;
  setPhase: (phase: GamePhase) => void;
  addChatItem: (from: string, text: string, t: string, kind?: 'msg' | 'sys') => void;
  setPendingRemoteMove: (move: { sb: number; cell: number } | null) => void;
  setIsPublic: (isPublic: boolean) => void;
  setTimeControlSeconds: (seconds: number) => void;
  setMyUserId: (userId: string | null) => void;
  setOpponentUserId: (userId: string | null) => void;
  setActiveMatch: (matchId: string, timeControlSeconds: number) => void;
  /** Like setActiveMatch, but without resetting the clock to full time — pair with applyClockSync for a resumed match. */
  attachActiveMatch: (matchId: string) => void;
  applyClockSync: (sync: { moveCount: number; nextTurn: Player; timeRemainingX: number; timeRemainingO: number }) => void;
  clearActiveMatch: () => void;

  // Outgoing actions
  createRoom: (playerName: string, playerId: string, isPublic?: boolean, hostElo?: number, timeControl?: string, timeControlSeconds?: number) => string;
  joinRoom: (code: string, playerName: string, playerId: string) => void;
  sendReady: (ready: boolean) => void;
  sendStartGame: () => void;
  sendMove: (sb: number, cell: number) => void;
  sendChat: (text: string) => void;
  cleanupRoom: () => void;
  reset: () => void;
}

const INITIAL = {
  status: 'idle' as ConnectionStatus,
  roomCode: null as string | null,
  mySide: null as Player | null,
  myName: '',
  myPlayerId: '',
  isHost: false,
  isPublic: false,
  timeControlSeconds: 300,
  players: [] as RoomPlayer[],
  phase: 'lobby' as GamePhase,
  chatItems: [] as ChatItem[],
  pendingRemoteMove: null as { sb: number; cell: number } | null,
  myUserId: null as string | null,
  opponentUserId: null as string | null,
  activeMatchId: null as string | null,
  clockSync: null as ClockSync | null,
  wasAuthoritative: false,
};

export const useNetworkStore = create<NetworkStore>()(
  devtools(
    (set, get) => ({
      ...INITIAL,

      setStatus: (status) => set({ status }),
      setPlayers: (players) => set({ players }),
      addPlayer: (player) => set((s) => ({ players: [...s.players, player] })),
      setPlayerReady: (playerId, ready) => set((s) => ({
        players: s.players.map(p => p.playerId === playerId ? { ...p, ready } : p),
      })),
      setPhase: (phase) => set({ phase }),
      addChatItem: (from, text, t, kind = 'msg') => set((s) => ({
        chatItems: [...s.chatItems, { from, text, t, kind }],
      })),
      setPendingRemoteMove: (move) => set({ pendingRemoteMove: move }),
      setIsPublic: (isPublic) => set({ isPublic }),
      setTimeControlSeconds: (seconds) => set({ timeControlSeconds: seconds }),
      setMyUserId: (userId) => set({ myUserId: userId }),
      setOpponentUserId: (userId) => set({ opponentUserId: userId }),

      setActiveMatch: (matchId, timeControlSeconds) => set({
        activeMatchId: matchId,
        wasAuthoritative: true,
        clockSync: {
          syncedAtClientMs: Date.now(),
          timeRemainingX: timeControlSeconds,
          timeRemainingO: timeControlSeconds,
          turn: 'X',
          moveCount: 0,
        },
      }),

      attachActiveMatch: (matchId) => set({ activeMatchId: matchId, wasAuthoritative: true }),

      applyClockSync: ({ moveCount, nextTurn, timeRemainingX, timeRemainingO }) => set({
        clockSync: {
          syncedAtClientMs: Date.now(),
          timeRemainingX,
          timeRemainingO,
          turn: nextTurn,
          moveCount,
        },
      }),

      clearActiveMatch: () => set({ activeMatchId: null, clockSync: null }),

      createRoom: (playerName, playerId, isPublic = false, hostElo = 0, _timeControl = 'blitz', timeControlSeconds = 300) => {
        const code = generateCode();
        const hostPlayer: import('@/types/network.types').RoomPlayer = {
          playerId, name: playerName, side: 'X', isHost: true, ready: false, elo: hostElo, ping: 0,
        };
        set({
          ...INITIAL,
          myName: playerName,
          myPlayerId: playerId,
          mySide: 'X',
          isHost: true,
          isPublic: isPublic,
          timeControlSeconds,
          status: 'connecting',
          roomCode: code,
          players: [hostPlayer],
        });
        return code;
      },

      joinRoom: (code, playerName, playerId) => {
        set({
          ...INITIAL,
          myName: playerName,
          myPlayerId: playerId,
          mySide: 'O',
          isHost: false,
          status: 'connecting',
          roomCode: code,
        });
      },

      sendReady: (ready) => {
        const { myPlayerId } = get();
        set((s) => ({
          players: s.players.map(p => p.playerId === myPlayerId ? { ...p, ready } : p),
        }));
      },

      sendStartGame: () => {},

      cleanupRoom: () => {},

      sendMove: (_sb, _cell) => {},

      sendChat: (text) => {
        const { myName } = get();
        const t = nowTime();
        set((s) => ({
          chatItems: [...s.chatItems, { from: myName, text, t, kind: 'msg' }],
        }));
      },

      reset: () => {
        set(INITIAL);
      },
    }),
    { name: 'NetworkStore' }
  )
);
