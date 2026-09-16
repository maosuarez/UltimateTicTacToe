import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { GameState, Player } from '@ultimate-tricki/types';
import { initGame, checkWin, checkMetaWin } from '@ultimate-tricki/game-core';

// Web has no AI opponent (see openspec ai-engine spec: "Desktop-Only Availability"),
// so mode is limited to local hot-seat and online multiplayer.
export type GameMode = 'local' | 'online';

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

interface GameStore {
  game: GameState;
  playerX: string;
  playerO: string;
  gameWinner: Player | 'draw' | null;
  isActive: boolean;
  mode: GameMode;
  startedAt: string | null;
  timeX: number;
  timeO: number;
  initialTime: number;

  startLocalGame: (nameX: string, nameO: string, timeSecs?: number) => void;
  startOnlineGame: (nameX: string, nameO: string, timeSecs?: number) => void;
  makeMove: (sb: number, cell: number) => void;
  applyRemoteMove: (sb: number, cell: number) => void;
  tickTimer: () => void;
  resetGame: () => void;
}

export const useGameStore = create<GameStore>()(
  devtools(
    (set, get) => ({
      game: initGame(),
      playerX: 'Player X',
      playerO: 'Player O',
      gameWinner: null,
      isActive: false,
      mode: 'local',
      startedAt: null,
      timeX: 300,
      timeO: 300,
      initialTime: 300,

      startLocalGame: (nameX, nameO, timeSecs) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          gameWinner: null,
          isActive: true,
          mode: 'local',
          startedAt: new Date().toISOString(),
          timeX: timeSecs ?? 300,
          timeO: timeSecs ?? 300,
          initialTime: timeSecs ?? 300,
        }),

      startOnlineGame: (nameX, nameO, timeSecs) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          gameWinner: null,
          isActive: true,
          mode: 'online',
          startedAt: new Date().toISOString(),
          timeX: timeSecs ?? 300,
          timeO: timeSecs ?? 300,
          initialTime: timeSecs ?? 300,
        }),

      makeMove: (sb, cell) => {
        const { game, gameWinner } = get();
        if (gameWinner !== null) return;
        const result = applyMove(game, sb, cell);
        if (result.isValid) {
          set({ game: result.nextState, gameWinner: result.gameWinner });
        }
      },

      // Applies a move received from the remote peer without re-validating turn
      // ownership client-side beyond the shared rule engine (same as makeMove).
      applyRemoteMove: (sb, cell) => {
        get().makeMove(sb, cell);
      },

      tickTimer: () => {
        const { game, initialTime, gameWinner } = get();
        if (gameWinner !== null) return;
        if (initialTime >= 9999) return;
        if (game.turn === 'X') {
          const newTime = Math.max(0, get().timeX - 1);
          set({ timeX: newTime });
          if (newTime === 0) set({ gameWinner: 'O', isActive: false });
        } else {
          const newTime = Math.max(0, get().timeO - 1);
          set({ timeO: newTime });
          if (newTime === 0) set({ gameWinner: 'X', isActive: false });
        }
      },

      resetGame: () =>
        set({ game: initGame(), gameWinner: null, isActive: false, startedAt: null, timeX: 300, timeO: 300, initialTime: 300 }),
    }),
    { name: 'WebGameStore' }
  )
);
