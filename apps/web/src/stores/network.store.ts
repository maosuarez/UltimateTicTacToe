import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { ConnectionFailure, ConnectionStatus, GamePhase, RoomPlayer } from '@/types/network.types';
import type { Player } from '@ultimate-tricki/types';
import type { ClockSync } from '@ultimate-tricki/game-core';

export type { ClockSync };

function generateCode(): string {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = () => c[Math.floor(Math.random() * c.length)];
  return `${r()}${r()}${r()}-${r()}${r()}${r()}`;
}

function nowTime(): string {
  return new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });
}

export interface ChatItem {
  from: string;
  text: string;
  t: string;
  kind: 'msg' | 'sys';
}

interface NetworkStore {
  status: ConnectionStatus;
  /** Set while the room is unusable; cleared by a retry or a late host reply. */
  failure: ConnectionFailure | null;
  /** True when the public listing could not be published; the code still works. */
  listingFailed: boolean;
  roomCode: string | null;
  mySide: Player | null;
  myName: string;
  myPlayerId: string;
  isHost: boolean;
  isPublic: boolean;
  /** Seconds each side starts with. Known at createRoom time for the host; the joiner learns it from the 'game_started' message (see useOnlineGame). */
  timeControlSeconds: number;
  /** Time control label published in the public listing. */
  timeControl: string;
  players: RoomPlayer[];
  phase: GamePhase;
  chatItems: ChatItem[];

  // Server-authoritative match state (see design.md's RPC-authoritative /
  // MQTT-instant-delivery decision). `activeMatchId` is null whenever either
  // side is a guest — the match then stays pure peer-relay, unchanged from
  // before this feature.
  myUserId: string | null;
  opponentUserId: string | null;
  activeMatchId: string | null;
  clockSync: ClockSync | null;
  /** True once this room ever became an authoritative match — unlike activeMatchId, not cleared when the match ends, only by reset(). */
  wasAuthoritative: boolean;

  setStatus: (status: ConnectionStatus) => void;
  setFailure: (failure: ConnectionFailure | null) => void;
  setListingFailed: (failed: boolean) => void;
  /** Clears the failure and goes back to connecting, keeping the room and its players. */
  beginRetry: () => void;
  setPlayers: (players: RoomPlayer[]) => void;
  /** Adds the player, or replaces the entry with the same id. */
  addPlayer: (player: RoomPlayer) => void;
  setPlayerReady: (playerId: string, ready: boolean) => void;
  setPhase: (phase: GamePhase) => void;
  addChatItem: (from: string, text: string, t: string, kind?: 'msg' | 'sys') => void;
  setTimeControlSeconds: (seconds: number) => void;
  setMyUserId: (userId: string | null) => void;
  setOpponentUserId: (userId: string | null) => void;
  setActiveMatch: (matchId: string, timeControlSeconds: number) => void;
  /** Like setActiveMatch, but without resetting the clock to full time — pair with applyClockSync for a resumed match. */
  attachActiveMatch: (matchId: string) => void;
  applyClockSync: (sync: { moveCount: number; nextTurn: Player; timeRemainingX: number; timeRemainingO: number }) => void;
  clearActiveMatch: () => void;

  createRoom: (playerName: string, playerId: string, isPublic?: boolean, hostElo?: number, timeControlSeconds?: number, timeControl?: string) => string;
  joinRoom: (code: string, playerName: string, playerId: string) => void;
  sendChat: (text: string) => void;
  reset: () => void;
}

const INITIAL = {
  status: 'idle' as ConnectionStatus,
  failure: null as ConnectionFailure | null,
  listingFailed: false,
  roomCode: null as string | null,
  mySide: null as Player | null,
  myName: '',
  myPlayerId: '',
  isHost: false,
  isPublic: false,
  timeControlSeconds: 300,
  timeControl: 'blitz',
  players: [] as RoomPlayer[],
  phase: 'lobby' as GamePhase,
  chatItems: [] as ChatItem[],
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
      setFailure: (failure) =>
        set((s) => ({ failure, status: failure === 'config' || failure === 'broker' ? 'error' : s.status })),
      setListingFailed: (listingFailed) => set({ listingFailed }),
      beginRetry: () => set({ failure: null, status: 'connecting' }),
      setPlayers: (players) => set({ players }),
      addPlayer: (player) =>
        set((s) => ({ players: [...s.players.filter((p) => p.playerId !== player.playerId), player] })),
      setPlayerReady: (playerId, ready) =>
        set((s) => ({ players: s.players.map((p) => (p.playerId === playerId ? { ...p, ready } : p)) })),
      setPhase: (phase) => set({ phase }),
      addChatItem: (from, text, t, kind = 'msg') =>
        set((s) => ({ chatItems: [...s.chatItems, { from, text, t, kind }] })),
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

      createRoom: (playerName, playerId, isPublic = false, hostElo = 0, timeControlSeconds = 300, timeControl = 'blitz') => {
        const code = generateCode();
        const hostPlayer: RoomPlayer = { playerId, name: playerName, side: 'X', isHost: true, ready: false, elo: hostElo, ping: 0 };
        set({ ...INITIAL, myName: playerName, myPlayerId: playerId, mySide: 'X', isHost: true, isPublic, timeControlSeconds, timeControl, status: 'connecting', roomCode: code, players: [hostPlayer] });
        return code;
      },

      joinRoom: (code, playerName, playerId) => {
        set({ ...INITIAL, myName: playerName, myPlayerId: playerId, mySide: 'O', isHost: false, status: 'connecting', roomCode: code });
      },

      sendChat: (text) => {
        const { myName } = get();
        const t = nowTime();
        set((s) => ({ chatItems: [...s.chatItems, { from: myName, text, t, kind: 'msg' }] }));
      },

      reset: () => set(INITIAL),
    }),
    { name: 'WebNetworkStore' }
  )
);
