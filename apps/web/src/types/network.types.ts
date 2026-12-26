// Web-local mirror of apps/desktop/src/types/network.types.ts.
// Kept as a per-app type (not moved into packages/types) because it describes
// the WebSocket/Web PubSub wire protocol, not core game domain state.
import type { RoomRefusedMsg, SessionMsg } from '@ultimate-tricki/game-core';
import type { Player, RatedWire, TimeControlWire } from '@ultimate-tricki/types';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error' | 'disconnected';
/** Why the room cannot be used: no broker access, no broker connection, nobody answered, it is mine, or somebody is in another match. */
export type ConnectionFailure = 'config' | 'broker' | 'no_host' | 'self' | 'busy';
export type GamePhase = 'lobby' | 'playing' | 'ended';

export interface RoomPlayer {
  playerId: string;
  name: string;
  side: Player | null;
  ready: boolean;
  elo: number;
  ping: number;
  isHost: boolean;
  /** Supabase account id, sent in room_state so each side knows whether the other has an account. */
  userId?: string;
  /** True for an anonymous session: it has a userId but no account. Missing: an account. */
  guest?: boolean;
}

// Messages sent between clients via the Web PubSub group. Must stay in sync
// with apps/desktop/src/types/network.types.ts — both clients join the same group.
//
// `userId` on host_joined/player_joined carries the player's Supabase
// auth.uid() (omitted/undefined for guests, who have no profiles row). Both
// sides must supply one for the server-authoritative RPC path in
// useOnlineGame to activate at all — a guest opponent means the match stays
// pure peer-relay, same as before this change.
export type GameMsg =
  | SessionMsg
  | RoomRefusedMsg
  | { type: 'host_joined'; name: string; playerId: string; side: Player; userId?: string; guest?: boolean }
  // `appliesIncrement` is missing in versions that know no increment (see
  // agreedTimeControl in useOnlineGame).
  // `openingBalance` (see game-core) is missing in versions where the joiner always plays O.
  | { type: 'player_joined'; name: string; playerId: string; userId?: string; guest?: boolean; appliesIncrement?: boolean; openingBalance?: number }
  | ({ type: 'room_state'; players: RoomPlayer[] } & RatedWire)
  | { type: 'ready'; name: string; playerId: string; ready: boolean }
  // `rematch` starts another match in the same room, with the sides changed.
  | ({ type: 'game_started'; rematch?: boolean; id?: string } & TimeControlWire & RatedWire)
  // After a match: `want` asks for another one, false says the player left. Older clients ignore it.
  | { type: 'rematch'; want: boolean; id: string }
  // Sent by the host right after start_online_match succeeds. Absent
  // entirely when the match isn't authoritative (a guest is playing).
  | ({ type: 'match_started'; matchId: string } & TimeControlWire & RatedWire)
  // `n` is the move number (1-based); absent in messages from older clients.
  | { type: 'move'; sb: number; cell: number; n?: number }
  // Authoritative reconciliation broadcast — sent by whichever client just
  // had a submit_online_move RPC call succeed.
  | { type: 'clock_sync'; moveCount: number; nextTurn: Player; timeRemainingX: number; timeRemainingO: number; lastTurnStartedAt: string }
  | { type: 'player_resigned'; winner: Player }
  | { type: 'timeout_forfeit'; winner: Player }
  | { type: 'abandonment_forfeit'; winner: Player }
  // `id` lets a receiver drop a copy delivered twice; absent in older clients.
  // `code` is from the shared list of phrases and stickers. `text` is always empty: older clients require it.
  | { type: 'chat'; from: string; text: string; t: string; id?: string; code?: string };
