import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { GameState, Player, TerminationReason, TimeControl } from '@ultimate-tricki/types';
import { initGame, checkWin, checkMetaWin, reconcileClock, applyIncrement, startSeconds, TIME_PRESETS, UNLIMITED, drawSide, otherSide } from '@ultimate-tricki/game-core';
import { useNetworkStore } from './network.store';
import { useOpeningStore } from './opening.store';
import { DEFAULT_NAME_O, DEFAULT_NAME_X } from '../utils/playerName';
import { storedBotName, type BotLevel } from '../services/ai/bots';

export type GameMode = 'local' | 'online' | 'ai';

export interface MoveApplicationResult {
  nextState: GameState;
  gameWinner: Player | 'draw' | null;
  isValid: boolean;
}

function validateMove(game: GameState, sb: number, cell: number, gameWinner: Player | 'draw' | null): boolean {
  if (gameWinner !== null) return false;
  if (sb < 0 || sb > 8 || cell < 0 || cell > 8) return false;
  if (game.sb[sb].winner !== null) return false;
  if (game.sb[sb].cells[cell] !== null) return false;
  if (game.activeSb !== null && game.activeSb !== sb) return false;
  return true;
}

function applyMove(game: GameState, sb: number, cell: number): MoveApplicationResult {
  if (!validateMove(game, sb, cell, null)) {
    return { nextState: game, gameWinner: null, isValid: false };
  }

  const next: GameState = JSON.parse(JSON.stringify(game)) as GameState;
  next.sb[sb].cells[cell] = next.turn;

  const subResult = checkWin(next.sb[sb].cells);
  if (subResult.winner) {
    next.sb[sb].winner = subResult.winner;
    next.sb[sb].winLine = subResult.line;
  }

  const metaResult = checkMetaWin(next.sb.map((s) => s.winner));
  let gameWinner: Player | 'draw' | null = null;
  if (metaResult.winner === 'X' || metaResult.winner === 'O') {
    gameWinner = metaResult.winner;
  } else if (metaResult.winner === 'draw') {
    gameWinner = 'draw';
  }

  const targetSb = next.sb[cell];
  next.activeSb = targetSb.winner ? null : cell;

  const lastMoveNum = next.history[next.history.length - 1]?.n ?? 0;
  next.history = [...next.history, { n: lastMoveNum + 1, by: game.turn, sb, cell }];
  next.lastMove = { sb, cell };
  next.turn = next.turn === 'X' ? 'O' : 'X';

  return { nextState: next, gameWinner, isValid: true };
}

/** Draws the player's side for a game against a bot, and counts it for the next draw. */
function drawMySide(): Player {
  const { ai, count } = useOpeningStore.getState();
  const side = drawSide(ai);
  count('ai', side);
  return side;
}

interface GameStore {
  game: GameState;
  playerX: string;
  playerO: string;
  gameWinner: Player | 'draw' | null;
  terminationReason: TerminationReason | null;
  isActive: boolean;
  mode: GameMode;
  /** The bot of an 'ai' game and the side it plays; null in every other game. */
  botLevel: BotLevel | null;
  botSide: Player | null;
  startedAt: string | null;
  timeX: number;
  timeO: number;
  timeControl: TimeControl;

  startLocalGame: (nameX: string, nameO: string, timeControl: TimeControl) => void;
  /** A game against a built-in bot. The player's side is drawn, unless `mySide` says it. */
  startAiGame: (myName: string, level: BotLevel, mySide?: Player) => void;
  /** `startedAtMs` is for a match that began before, on this phone or another device. */
  startOnlineGame: (nameX: string, nameO: string, timeControl: TimeControl, startedAtMs?: number) => void;
  /** Overwrites the board directly — used to splice in a server-reconstructed state (see useResumeActiveMatch). */
  setGame: (game: GameState) => void;
  makeMove: (sb: number, cell: number) => void;
  applyRemoteMove: (sb: number, cell: number) => void;
  tickTimer: () => void;
  resetGame: () => void;
  /** Applies a server-confirmed resignation, timeout or abandonment — never a locally-guessed outcome. */
  applyServerTermination: (winner: Player, reason: Extract<TerminationReason, 'resignation' | 'timeout' | 'abandonment'>) => void;
}

export const useGameStore = create<GameStore>()(
  devtools(
    (set, get) => ({
      game: initGame(),
      playerX: DEFAULT_NAME_X,
      playerO: DEFAULT_NAME_O,
      gameWinner: null,
      terminationReason: null,
      isActive: false,
      mode: 'local',
      botLevel: null,
      botSide: null,
      startedAt: null,
      timeX: 300,
      timeO: 300,
      timeControl: TIME_PRESETS.blitz,

      startLocalGame: (nameX, nameO, timeControl) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          gameWinner: null,
          terminationReason: null,
          isActive: true,
          mode: 'local',
          botLevel: null,
          botSide: null,
          startedAt: new Date().toISOString(),
          timeX: startSeconds(timeControl),
          timeO: startSeconds(timeControl),
          timeControl,
        }),

      startAiGame: (myName, level, mySide = drawMySide()) =>
        set({
          game: initGame(),
          playerX: mySide === 'X' ? myName : storedBotName(level),
          playerO: mySide === 'X' ? storedBotName(level) : myName,
          gameWinner: null,
          terminationReason: null,
          isActive: true,
          mode: 'ai',
          botLevel: level,
          botSide: otherSide(mySide),
          startedAt: new Date().toISOString(),
          timeX: startSeconds(UNLIMITED),
          timeO: startSeconds(UNLIMITED),
          timeControl: UNLIMITED,
        }),

      startOnlineGame: (nameX, nameO, timeControl, startedAtMs = Date.now()) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          gameWinner: null,
          terminationReason: null,
          isActive: true,
          mode: 'online',
          botLevel: null,
          botSide: null,
          startedAt: new Date(startedAtMs).toISOString(),
          timeX: startSeconds(timeControl),
          timeO: startSeconds(timeControl),
          timeControl,
        }),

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
        set({ gameWinner: winner, terminationReason: reason }),

      resetGame: () =>
        set((s) => ({
          game: initGame(), gameWinner: null, terminationReason: null, isActive: false, startedAt: null, timeX: 300, timeO: 300, timeControl: TIME_PRESETS.blitz,
          // The two-player form starts from the last names, and a bot's must not be one of them.
          ...(s.mode === 'ai' ? { mode: 'local' as const, botLevel: null, botSide: null, playerX: DEFAULT_NAME_X, playerO: DEFAULT_NAME_O } : {}),
        })),
    }),
    { name: 'MobileGameStore' }
  )
);
