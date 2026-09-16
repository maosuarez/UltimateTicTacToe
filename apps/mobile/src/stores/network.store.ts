// Ported from apps/web/src/stores/network.store.ts — identical logic, no
// DOM/RN dependency in this file, so it carries over unchanged.
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { ConnectionStatus, GamePhase, RoomPlayer } from '../types/network.types';
import type { Player } from '@ultimate-tricki/types';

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
  roomCode: string | null;
  mySide: Player | null;
  myName: string;
  myPlayerId: string;
  isHost: boolean;
  isPublic: boolean;
  players: RoomPlayer[];
  phase: GamePhase;
  chatItems: ChatItem[];

  setStatus: (status: ConnectionStatus) => void;
  setPlayers: (players: RoomPlayer[]) => void;
  addPlayer: (player: RoomPlayer) => void;
  setPlayerReady: (playerId: string, ready: boolean) => void;
  setPhase: (phase: GamePhase) => void;
  addChatItem: (from: string, text: string, t: string, kind?: 'msg' | 'sys') => void;

  createRoom: (playerName: string, playerId: string, isPublic?: boolean, hostElo?: number) => string;
  joinRoom: (code: string, playerName: string, playerId: string) => void;
  sendChat: (text: string) => void;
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
  players: [] as RoomPlayer[],
  phase: 'lobby' as GamePhase,
  chatItems: [] as ChatItem[],
};

export const useNetworkStore = create<NetworkStore>()(
  devtools(
    (set, get) => ({
      ...INITIAL,

      setStatus: (status) => set({ status }),
      setPlayers: (players) => set({ players }),
      addPlayer: (player) => set((s) => ({ players: [...s.players, player] })),
      setPlayerReady: (playerId, ready) =>
        set((s) => ({ players: s.players.map((p) => (p.playerId === playerId ? { ...p, ready } : p)) })),
      setPhase: (phase) => set({ phase }),
      addChatItem: (from, text, t, kind = 'msg') =>
        set((s) => ({ chatItems: [...s.chatItems, { from, text, t, kind }] })),

      createRoom: (playerName, playerId, isPublic = false, hostElo = 0) => {
        const code = generateCode();
        const hostPlayer: RoomPlayer = { playerId, name: playerName, side: 'X', isHost: true, ready: false, elo: hostElo, ping: 0 };
        set({ ...INITIAL, myName: playerName, myPlayerId: playerId, mySide: 'X', isHost: true, isPublic, status: 'connecting', roomCode: code, players: [hostPlayer] });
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
    { name: 'MobileNetworkStore' }
  )
);
