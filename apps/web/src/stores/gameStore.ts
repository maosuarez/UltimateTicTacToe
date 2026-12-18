import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { GameState, Player, TerminationReason, TimeControl } from '@ultimate-tricki/types';
import { initGame, reconcileClock, applyIncrement, startSeconds, TIME_PRESETS } from '@ultimate-tricki/game-core';
import { applyMove } from '@/services/game-engine.service';
import { clearLocalMatch, loadLocalMatch, saveLocalMatch } from '@/services/local-match.service';
import { useNetworkStore } from '@/stores/network.store';

// Web has no AI opponent (see openspec ai-engine spec: "Desktop-Only Availability"),
// so mode is limited to local hot-seat and online multiplayer.
export type GameMode = 'local' | 'online';

/** A longer gap between two ticks means the device slept, not that someone was playing. */
const MAX_TICK_GAP_MS = 60_000;

interface GameStore {
  game: GameState;
  playerX: string;
  playerO: string;
  gameWinner: Player | 'draw' | null;
  terminationReason: TerminationReason | null;
  isActive: boolean;
  mode: GameMode;
  startedAt: string | null;
  timeX: number;
  timeO: number;
  timeControl: TimeControl;
  /** Side of the person who owns this device in a local game. The other one is their guest. */
  localSide: Player;
  /** Time played so far, up to `clockAt`. */
  playedMs: number;
  /** When `playedMs` was last updated; null while nobody is playing (match closed or finished). */
  clockAt: number | null;

  startLocalGame: (nameX: string, nameO: string, timeControl: TimeControl, localSide?: Player) => void;
  startOnlineGame: (nameX: string, nameO: string, timeControl: TimeControl) => void;
  /** Brings back the unfinished local game of a previous page load, if there is a valid one. */
  restoreLocalGame: () => void;
  /** Starts a new local game with the same players and time control, on swapped sides. */
  rematchLocalGame: () => void;
  /** Ends a local game as a loss of the side to move. */
  resignLocalGame: () => void;
  /** Starts and stops measuring the played time, as the match is shown or left. */
  resumePlayedTime: () => void;
  pausePlayedTime: () => void;
  /** Overwrites the board directly — used to splice in a server-reconstructed state (see useResumeActiveMatch). */
  setGame: (game: GameState) => void;
  makeMove: (sb: number, cell: number) => void;
  applyRemoteMove: (sb: number, cell: number) => void;
  tickTimer: () => void;
  resetGame: () => void;
  /** Applies a server-confirmed resignation, timeout or abandonment — never a locally-guessed outcome. */
  applyServerTermination: (winner: Player, reason: Extract<TerminationReason, 'resignation' | 'timeout' | 'abandonment'>) => void;
}

/** Adds the time since the last update to the played time. */
function lap({ playedMs, clockAt }: Pick<GameStore, 'playedMs' | 'clockAt'>): Pick<GameStore, 'playedMs' | 'clockAt'> {
  if (clockAt === null) return { playedMs, clockAt };
  const now = Date.now();
  return { playedMs: playedMs + Math.min(MAX_TICK_GAP_MS, Math.max(0, now - clockAt)), clockAt: now };
}

export const useGameStore = create<GameStore>()(
  devtools(
    (set, get) => ({
      game: initGame(),
      playerX: 'Player X',
      playerO: 'Player O',
      gameWinner: null,
      terminationReason: null,
      isActive: false,
      mode: 'local',
      startedAt: null,
      timeX: 300,
      timeO: 300,
      timeControl: TIME_PRESETS.blitz,
      localSide: 'X',
      playedMs: 0,
      clockAt: null,

      startLocalGame: (nameX, nameO, timeControl, localSide = 'X') =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          gameWinner: null,
          terminationReason: null,
          isActive: true,
          mode: 'local',
          localSide,
          startedAt: new Date().toISOString(),
          timeX: startSeconds(timeControl),
          timeO: startSeconds(timeControl),
          timeControl,
          playedMs: 0,
          clockAt: null,
        }),

      startOnlineGame: (nameX, nameO, timeControl) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          gameWinner: null,
          terminationReason: null,
          isActive: true,
          mode: 'online',
          startedAt: new Date().toISOString(),
          timeX: startSeconds(timeControl),
          timeO: startSeconds(timeControl),
          timeControl,
          playedMs: 0,
          clockAt: null,
        }),

      restoreLocalGame: () => {
        if (get().isActive) return;
        const saved = loadLocalMatch();
        if (saved) set({ ...saved, gameWinner: null, terminationReason: null, isActive: true, mode: 'local', clockAt: null });
      },

      rematchLocalGame: () => {
        const { playerX, playerO, timeControl, localSide, startLocalGame } = get();
        startLocalGame(playerO, playerX, timeControl, localSide === 'X' ? 'O' : 'X');
      },

      resignLocalGame: () => {
        const { game, gameWinner, mode } = get();
        if (mode !== 'local' || gameWinner !== null) return;
        set({ ...lap(get()), gameWinner: game.turn === 'X' ? 'O' : 'X', terminationReason: 'resignation' });
      },

      resumePlayedTime: () => {
        const { isActive, gameWinner } = get();
        if (isActive && gameWinner === null) set({ clockAt: Date.now() });
      },

      pausePlayedTime: () => {
        if (get().clockAt !== null) set({ ...lap(get()), clockAt: null });
      },

      setGame: (game) => set({ game }),

      makeMove: (sb, cell) => {
        const { game, gameWinner, mode, timeX, timeO, timeControl } = get();
        if (gameWinner !== null) return;
        const result = applyMove(game, sb, cell);
        if (result.isValid) {
          // With a server clock the increment arrives in the next sync, which the
          // deciding move doesn't wait for.
          const serverClock = mode === 'online' && useNetworkStore.getState().clockSync !== null;
          set({
            ...lap(get()),
            ...(serverClock && result.gameWinner === null ? {} : applyIncrement({ timeX, timeO }, game.turn, timeControl)),
            game: result.nextState,
            gameWinner: result.gameWinner,
            terminationReason: result.gameWinner !== null ? 'grid_victory' : null,
          });
        }
      },

      // Applies a move received from the remote peer without re-validating turn
      // ownership client-side beyond the shared rule engine (same as makeMove).
      applyRemoteMove: (sb, cell) => {
        get().makeMove(sb, cell);
      },

      tickTimer: () => {
        const { game, timeControl, gameWinner, mode } = get();
        if (gameWinner !== null) return;
        set(lap(get()));
        if (timeControl.unlimited) return;

        // Online matches anchor the displayed countdown to the last
        // server-authoritative clock sync instead of decrementing blindly —
        // see design.md's client clock reconciliation model. Reaching 0 here
        // only clamps the display: the match doesn't end until
        // claim_online_timeout confirms it server-side (see useOnlineGame).
        if (mode === 'online') {
          const sync = useNetworkStore.getState().clockSync;
          if (sync) {
            set(reconcileClock(sync, Date.now()));
            return;
          }
          // No sync yet (guest opponent — non-authoritative match): fall
          // through to the legacy local countdown below.
        }

        if (game.turn === 'X') {
          const newTime = Math.max(0, get().timeX - 1);
          set({ timeX: newTime });
          if (newTime === 0) set({ gameWinner: 'O', terminationReason: 'timeout' });
        } else {
          const newTime = Math.max(0, get().timeO - 1);
          set({ timeO: newTime });
          if (newTime === 0) set({ gameWinner: 'X', terminationReason: 'timeout' });
        }
      },

      applyServerTermination: (winner, reason) =>
        set({ ...lap(get()), gameWinner: winner, terminationReason: reason }),

      resetGame: () =>
        set({ game: initGame(), gameWinner: null, terminationReason: null, isActive: false, startedAt: null, timeX: 300, timeO: 300, timeControl: TIME_PRESETS.blitz, localSide: 'X', playedMs: 0, clockAt: null }),
    }),
    { name: 'WebGameStore' }
  )
);

// Keeps the stored copy of a local game in step with the store. An online match
// leaves it alone: that one is kept by the server.
useGameStore.subscribe((state) => {
  if (state.mode !== 'local') return;
  if (state.isActive && state.gameWinner === null) saveLocalMatch(state);
  else clearLocalMatch();
});
