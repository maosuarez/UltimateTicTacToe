import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { ConnectionFailure, ConnectionStatus, GamePhase, RoomPlayer } from '@/types/network.types';
import type { Player, TimeControl } from '@ultimate-tricki/types';
import { TIME_PRESETS, startSeconds, type ClockSync } from '@ultimate-tricki/game-core';

export type { ClockSync };

function generateCode(): string {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = () => c[Math.floor(Math.random() * c.length)];
  return `${r()}${r()}${r()}-${r()}${r()}${r()}`;
}

/** A system line is stored as a key so it follows the language; `at` is formatted when shown. */
export interface ChatNotice {
  key: 'lobby.sys.created' | 'lobby.sys.joined' | 'lobby.sys.synced';
  name?: string;
}

export interface ChatItem {
  from: string;
  text: string;
  /** Epoch milliseconds. */
  at: number;
  kind: 'msg' | 'sys';
  notice?: ChatNotice;
}

interface NetworkStore {
  status: ConnectionStatus;
  /** Set while the room is unusable; cleared by a retry or a late host reply. */
  failure: ConnectionFailure | null;
  /** True while the opponent of a server-tracked match is known to be disconnected. */
  opponentAway: boolean;
  roomCode: string | null;
  mySide: Player | null;
  myName: string;
  myPlayerId: string;
  isHost: boolean;
  isPublic: boolean;
  /** Known at createRoom time for the host; the joiner learns it from the 'game_started' message (see useOnlineGame). */
  timeControl: TimeControl;
  /** Whether the joiner's version adds the increment to its own clock. Host only. */
  opponentAppliesIncrement: boolean;
  /** The host's choice for this match, fixed once an opponent joins. Public rooms and missing values are rated. */
  rated: boolean;
  /** True when the value stored for the match differs from the one the lobby showed. */
  ratedMismatch: boolean;
  players: RoomPlayer[];
  phase: GamePhase;
  chatItems: ChatItem[];

  // Server-authoritative match state (see design.md's RPC-authoritative /
  // MQTT-instant-delivery decision). `activeMatchId` is null whenever either
  // side is a guest — the match then stays pure peer-relay, unchanged from
  // before this feature.
  myUserId: string | null;
  opponentUserId: string | null;
  /** Anonymous sessions have a userId but no account, so they are never rated. */
  myIsGuest: boolean;
  opponentIsGuest: boolean;
  activeMatchId: string | null;
  clockSync: ClockSync | null;
  /** True once this room ever became an authoritative match — unlike activeMatchId, not cleared when the match ends, only by reset(). Lets late effects (e.g. GamePage's legacy save-on-end path) tell a just-finished authoritative match apart from a non-authoritative (guest) one after clearActiveMatch() has already run. */
  wasAuthoritative: boolean;

  // Internal setters (used by useOnlineGame hook)
  setStatus: (status: ConnectionStatus) => void;
  setFailure: (failure: ConnectionFailure | null) => void;
  setOpponentAway: (away: boolean) => void;
  /** Clears the failure and goes back to connecting, keeping the room and its players. */
  beginRetry: () => void;
  setPlayers: (players: RoomPlayer[]) => void;
  /** Adds the player, or replaces the entry with the same id (a retried join announces itself again). */
  addPlayer: (player: RoomPlayer) => void;
  setPlayerReady: (playerId: string, ready: boolean) => void;
  setPhase: (phase: GamePhase) => void;
  addChatItem: (from: string, text: string, at: number, kind?: 'msg' | 'sys', notice?: ChatNotice) => void;
  setIsPublic: (isPublic: boolean) => void;
  setTimeControl: (timeControl: TimeControl) => void;
  setOpponentAppliesIncrement: (applies: boolean) => void;
  setRated: (rated: boolean) => void;
  setRatedMismatch: (mismatch: boolean) => void;
  setMyUserId: (userId: string | null) => void;
  setOpponentUserId: (userId: string | null) => void;
  setMyIsGuest: (guest: boolean) => void;
  setOpponentIsGuest: (guest: boolean) => void;
  setActiveMatch: (matchId: string, timeControl: TimeControl) => void;
  /** Like setActiveMatch, but without resetting the clock to full time — pair with applyClockSync for a resumed match. */
  attachActiveMatch: (matchId: string) => void;
  /** `turnElapsedSeconds` is the part of the current turn already spent when the sync was made; 0 when left out. */
  applyClockSync: (sync: { moveCount: number; nextTurn: Player; timeRemainingX: number; timeRemainingO: number; turnElapsedSeconds?: number }) => void;
  clearActiveMatch: () => void;

  // Outgoing actions
  createRoom: (playerName: string, playerId: string, isPublic?: boolean, hostElo?: number, timeControl?: TimeControl, rated?: boolean) => string;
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
  failure: null as ConnectionFailure | null,
  opponentAway: false,
  roomCode: null as string | null,
  mySide: null as Player | null,
  myName: '',
  myPlayerId: '',
  isHost: false,
  isPublic: false,
  timeControl: TIME_PRESETS.blitz as TimeControl,
  opponentAppliesIncrement: false,
  rated: true,
  ratedMismatch: false,
  players: [] as RoomPlayer[],
  phase: 'lobby' as GamePhase,
  chatItems: [] as ChatItem[],
  myUserId: null as string | null,
  opponentUserId: null as string | null,
  myIsGuest: false,
  opponentIsGuest: false,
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
      setOpponentAway: (opponentAway) => set({ opponentAway }),
      beginRetry: () => set({ failure: null, status: 'connecting' }),
      setPlayers: (players) => set({ players }),
      addPlayer: (player) => set((s) => ({ players: [...s.players.filter((p) => p.playerId !== player.playerId), player] })),
      setPlayerReady: (playerId, ready) => set((s) => ({
        players: s.players.map(p => p.playerId === playerId ? { ...p, ready } : p),
      })),
      setPhase: (phase) => set({ phase }),
      addChatItem: (from, text, at, kind = 'msg', notice) => set((s) => ({
        chatItems: [...s.chatItems, { from, text, at, kind, notice }],
      })),
      setIsPublic: (isPublic) => set({ isPublic }),
      setTimeControl: (timeControl) => set({ timeControl }),
      setOpponentAppliesIncrement: (opponentAppliesIncrement) => set({ opponentAppliesIncrement }),
      setRated: (rated) => set({ rated }),
      setRatedMismatch: (ratedMismatch) => set({ ratedMismatch }),
      setMyUserId: (userId) => set({ myUserId: userId }),
      setOpponentUserId: (userId) => set({ opponentUserId: userId }),
      setMyIsGuest: (myIsGuest) => set({ myIsGuest }),
      setOpponentIsGuest: (opponentIsGuest) => set({ opponentIsGuest }),

      setActiveMatch: (matchId, timeControl) => set({
        activeMatchId: matchId,
        wasAuthoritative: true,
        clockSync: {
          syncedAtClientMs: Date.now(),
          timeRemainingX: startSeconds(timeControl),
          timeRemainingO: startSeconds(timeControl),
          turn: 'X',
          moveCount: 0,
        },
      }),

      attachActiveMatch: (matchId) => set({ activeMatchId: matchId, wasAuthoritative: true }),

      applyClockSync: ({ moveCount, nextTurn, timeRemainingX, timeRemainingO, turnElapsedSeconds = 0 }) => set({
        clockSync: {
          syncedAtClientMs: Date.now() - turnElapsedSeconds * 1000,
          timeRemainingX,
          timeRemainingO,
          turn: nextTurn,
          moveCount,
        },
      }),

      clearActiveMatch: () => set({ activeMatchId: null, clockSync: null, opponentAway: false }),

      createRoom: (playerName, playerId, isPublic = false, hostElo = 0, timeControl = TIME_PRESETS.blitz, rated = true) => {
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
          timeControl,
          rated: isPublic || rated,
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
        set((s) => ({
          chatItems: [...s.chatItems, { from: myName, text, at: Date.now(), kind: 'msg' }],
        }));
      },

      reset: () => {
        set(INITIAL);
      },
    }),
    { name: 'NetworkStore' }
  )
);
