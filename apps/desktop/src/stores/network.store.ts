import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { ConnectionFailure, ConnectionStatus, GamePhase, RoomPlayer } from '@/types/network.types';
import type { Player, TimeControl } from '@ultimate-tricki/types';
import { TIME_PRESETS, startSeconds, type ClockSync, CHAT_COOLDOWN_MS, acceptChat, type ChatCode, REMATCH_SILENT_MS, otherSide, type RivalRematch } from '@ultimate-tricki/game-core';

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

/** A line of the chat. There is no free text: players only send codes of the shared list. */
export type ChatItem =
  /** `at` is in epoch milliseconds. */
  | { kind: 'sys'; at: number; notice: ChatNotice }
  | { kind: 'msg'; at: number; from: string; code: ChatCode; mine: boolean };

interface NetworkStore {
  status: ConnectionStatus;
  /** Set while the room is unusable; cleared by a retry or a late host reply. */
  failure: ConnectionFailure | null;
  /** True while the opponent of a server-tracked match is known to be disconnected. */
  opponentAway: boolean;
  roomCode: string | null;
  /** Null until the host draws the sides, when the rival joins. */
  mySide: Player | null;
  myName: string;
  myPlayerId: string;
  isHost: boolean;
  isPublic: boolean;
  /** A room from a friend's challenge: the match starts when the friend joins, with no lobby. */
  autoStart: boolean;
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
  /** The player chose not to see the rival's messages; lasts as long as the room. */
  chatMuted: boolean;
  /** A message was just sent: the next one has to wait. */
  chatCooling: boolean;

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
  /** When this device started or took the active match; the latest one keeps it. */
  playingSince: number;
  clockSync: ClockSync | null;
  /** True once this match became an authoritative one. Unlike activeMatchId, it stays true when the match ends. */
  wasAuthoritative: boolean;

  /** When I last asked for a rematch; null until then. */
  rematchAskedAt: number | null;
  /** My request has waited too long for an answer. */
  rematchSilent: boolean;
  rivalRematch: RivalRematch;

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
  addChatNotice: (notice: ChatNotice) => void;
  /** Shows a message from the rival, if it is on the list and may be shown. */
  receiveChat: (from: string, code: unknown) => void;
  setChatMuted: (muted: boolean) => void;
  setIsPublic: (isPublic: boolean) => void;
  setTimeControl: (timeControl: TimeControl) => void;
  setOpponentAppliesIncrement: (applies: boolean) => void;
  setRated: (rated: boolean) => void;
  /** Gives me this side and the other one to the rest of the room. */
  assignSides: (mySide: Player) => void;
  setAutoStart: (autoStart: boolean) => void;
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
  /** Forgets the previous match of this room; a rematch also changes my side. */
  beginMatch: (rematch: boolean) => void;
  askRematch: () => void;
  setRivalRematch: (rivalRematch: RivalRematch) => void;

  // Outgoing actions
  createRoom: (playerName: string, playerId: string, isPublic?: boolean, hostElo?: number, timeControl?: TimeControl, rated?: boolean) => string;
  joinRoom: (code: string, playerName: string, playerId: string) => void;
  sendReady: (ready: boolean) => void;
  sendStartGame: () => void;
  sendMove: (sb: number, cell: number) => void;
  /** Adds my message and starts the wait; false when it is too soon to send another. */
  sendChat: (code: ChatCode) => boolean;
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
  autoStart: false,
  timeControl: TIME_PRESETS.blitz as TimeControl,
  opponentAppliesIncrement: false,
  rated: true,
  ratedMismatch: false,
  players: [] as RoomPlayer[],
  phase: 'lobby' as GamePhase,
  chatItems: [] as ChatItem[],
  chatMuted: false,
  chatCooling: false,
  myUserId: null as string | null,
  opponentUserId: null as string | null,
  myIsGuest: false,
  opponentIsGuest: false,
  activeMatchId: null as string | null,
  playingSince: 0,
  clockSync: null as ClockSync | null,
  wasAuthoritative: false,
  rematchAskedAt: null as number | null,
  rematchSilent: false,
  rivalRematch: 'none' as RivalRematch,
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
      addChatNotice: (notice) =>
        set((s) => ({ chatItems: [...s.chatItems, { kind: 'sys', at: Date.now(), notice }] })),
      receiveChat: (from, received) => {
        const { chatItems, chatMuted } = get();
        const now = Date.now();
        const last = chatItems.filter((c) => c.kind === 'msg' && !c.mine).at(-1);
        const code = acceptChat({ code: received, muted: chatMuted, lastAt: last?.at ?? null, now });
        if (code !== null) set({ chatItems: [...chatItems, { kind: 'msg', at: now, from, code, mine: false }] });
      },
      setChatMuted: (chatMuted) => set({ chatMuted }),
      setIsPublic: (isPublic) => set({ isPublic }),
      setTimeControl: (timeControl) => set({ timeControl }),
      setOpponentAppliesIncrement: (opponentAppliesIncrement) => set({ opponentAppliesIncrement }),
      setRated: (rated) => set({ rated }),
      assignSides: (mySide) =>
        set((s) => ({ mySide, players: s.players.map((p) => ({ ...p, side: p.playerId === s.myPlayerId ? mySide : otherSide(mySide) })) })),
      setAutoStart: (autoStart) => set({ autoStart }),
      setRatedMismatch: (ratedMismatch) => set({ ratedMismatch }),
      setMyUserId: (userId) => set({ myUserId: userId }),
      setOpponentUserId: (userId) => set({ opponentUserId: userId }),
      setMyIsGuest: (myIsGuest) => set({ myIsGuest }),
      setOpponentIsGuest: (opponentIsGuest) => set({ opponentIsGuest }),

      setActiveMatch: (matchId, timeControl) => set({
        activeMatchId: matchId, playingSince: Date.now(),
        wasAuthoritative: true,
        clockSync: {
          syncedAtClientMs: Date.now(),
          timeRemainingX: startSeconds(timeControl),
          timeRemainingO: startSeconds(timeControl),
          turn: 'X',
          moveCount: 0,
        },
      }),

      attachActiveMatch: (matchId) => set({ activeMatchId: matchId, playingSince: Date.now(), wasAuthoritative: true }),

      // The answer to my move can arrive after the rival's next one: an older clock never replaces a newer one.
      applyClockSync: ({ moveCount, nextTurn, timeRemainingX, timeRemainingO, turnElapsedSeconds = 0 }) => set((s) => (s.clockSync !== null && moveCount < s.clockSync.moveCount ? s : {
        clockSync: {
          syncedAtClientMs: Date.now() - turnElapsedSeconds * 1000,
          timeRemainingX,
          timeRemainingO,
          turn: nextTurn,
          moveCount,
        },
      })),

      clearActiveMatch: () => set({ activeMatchId: null, clockSync: null, opponentAway: false }),

      beginMatch: (rematch) =>
        set((s) => ({
          activeMatchId: null, clockSync: null, wasAuthoritative: false,
          rematchAskedAt: null, rematchSilent: false, rivalRematch: 'none',
          // A match can only begin without sides if the message with them was lost.
          mySide: s.mySide === null ? (s.isHost ? 'X' : 'O') : rematch ? otherSide(s.mySide) : s.mySide,
        })),

      askRematch: () => {
        const at = Date.now();
        set({ rematchAskedAt: at, rematchSilent: false });
        setTimeout(() => { if (get().rematchAskedAt === at) set({ rematchSilent: true }); }, REMATCH_SILENT_MS);
      },

      setRivalRematch: (rivalRematch) => set({ rivalRematch }),

      createRoom: (playerName, playerId, isPublic = false, hostElo = 0, timeControl = TIME_PRESETS.blitz, rated = true) => {
        const code = generateCode();
        const hostPlayer: import('@/types/network.types').RoomPlayer = {
          playerId, name: playerName, side: null, isHost: true, ready: false, elo: hostElo, ping: 0,
        };
        set({
          ...INITIAL,
          myName: playerName,
          myPlayerId: playerId,
          mySide: null,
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
          mySide: null,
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

      sendChat: (code) => {
        const { myName, chatItems, chatCooling } = get();
        if (chatCooling) return false;
        set({ chatItems: [...chatItems, { kind: 'msg', at: Date.now(), from: myName, code, mine: true }], chatCooling: true });
        setTimeout(() => set({ chatCooling: false }), CHAT_COOLDOWN_MS);
        return true;
      },

      reset: () => {
        set(INITIAL);
      },
    }),
    { name: 'NetworkStore' }
  )
);
