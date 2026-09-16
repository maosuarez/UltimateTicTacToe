// Mobile-local mirror of apps/web/src/types/network.types.ts and
// apps/desktop/src/types/network.types.ts. Kept as a per-app type (not moved
// into packages/types) because it describes the WebSocket/Web PubSub wire
// protocol, not core game domain state — same judgment call apps/web made.
import type { Player } from '@ultimate-tricki/types';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error' | 'disconnected';
export type GamePhase = 'lobby' | 'playing' | 'ended';

export interface RoomPlayer {
  playerId: string;
  name: string;
  side: Player | null;
  ready: boolean;
  elo: number;
  ping: number;
  isHost: boolean;
}

// Messages sent between clients via the Web PubSub group. Must stay in sync
// with apps/desktop and apps/web's network.types.ts — all three clients join
// the same group and must speak the identical wire format (mobile-native spec:
// "Multiplayer and Cloud Sync Parity" — no mobile-specific message format).
export type GameMsg =
  | { type: 'host_joined'; name: string; playerId: string; side: Player }
  | { type: 'player_joined'; name: string; playerId: string }
  | { type: 'room_state'; players: RoomPlayer[] }
  | { type: 'ready'; name: string; playerId: string; ready: boolean }
  | { type: 'game_started' }
  | { type: 'move'; sb: number; cell: number }
  | { type: 'chat'; from: string; text: string; t: string };
