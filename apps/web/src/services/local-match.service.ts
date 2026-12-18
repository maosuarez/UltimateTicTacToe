// Keeps the unfinished local match in this browser, so a reload continues it.
// Only the moves are stored: the board is rebuilt by replaying them, which also
// proves that the stored match is legal.
import { MAX_BASE_MINUTES, MAX_INCREMENT_SECONDS, initGame } from '@ultimate-tricki/game-core';
import type { GameState, Player, TimeControl } from '@ultimate-tricki/types';
import { applyMove } from './game-engine.service';

export const LOCAL_MATCH_KEY = 'tricki_web_local_match';
const VERSION = 1;

export interface LocalMatch {
  game: GameState;
  playerX: string;
  playerO: string;
  localSide: Player;
  timeControl: TimeControl;
  timeX: number;
  timeO: number;
  playedMs: number;
  startedAt: string | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isIntegerIn = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

function parseTimeControl(v: unknown): TimeControl | null {
  if (!isRecord(v)) return null;
  if (v.unlimited === true) return { unlimited: true };
  const { baseSeconds, incrementSeconds } = v;
  if (!isIntegerIn(baseSeconds, 1, MAX_BASE_MINUTES * 60) || !isIntegerIn(incrementSeconds, 0, MAX_INCREMENT_SECONDS)) return null;
  return { unlimited: false, baseSeconds, incrementSeconds };
}

/** The position after the stored moves, or null if one is illegal or they finish the match. */
function replay(moves: unknown): GameState | null {
  if (!Array.isArray(moves)) return null;
  let game = initGame();
  for (const move of moves as unknown[]) {
    if (!Array.isArray(move) || !isIntegerIn(move[0], 0, 8) || !isIntegerIn(move[1], 0, 8)) return null;
    const result = applyMove(game, move[0], move[1]);
    if (!result.isValid || result.gameWinner !== null) return null;
    game = result.nextState;
  }
  return game;
}

/** Reads a stored match. Null for anything that this version can't continue. */
export function parseLocalMatch(raw: string): LocalMatch | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.version !== VERSION) return null;

  const { playerX, playerO, localSide, timeX, timeO, playedMs, startedAt } = data;
  const game = replay(data.moves);
  const timeControl = parseTimeControl(data.timeControl);
  if (!game || !timeControl) return null;
  if (typeof playerX !== 'string' || typeof playerO !== 'string') return null;
  if (localSide !== 'X' && localSide !== 'O') return null;
  if (!isIntegerIn(timeX, 1, 1e6) || !isIntegerIn(timeO, 1, 1e6) || !isIntegerIn(playedMs, 0, 1e12)) return null;
  if (startedAt !== null && (typeof startedAt !== 'string' || Number.isNaN(Date.parse(startedAt)))) return null;
  return { game, playerX, playerO, localSide, timeControl, timeX, timeO, playedMs, startedAt };
}

export function saveLocalMatch({ game, playerX, playerO, localSide, timeControl, timeX, timeO, playedMs, startedAt }: LocalMatch): void {
  const moves = game.history.map((m) => [m.sb, m.cell]);
  try {
    localStorage.setItem(LOCAL_MATCH_KEY, JSON.stringify({
      version: VERSION, moves, playerX, playerO, localSide, timeControl, timeX, timeO, playedMs, startedAt,
    }));
  } catch {
    // Storage full or unavailable: the match goes on, it just won't survive a reload.
  }
}

/** The stored match. Data that can't be continued is deleted. */
export function loadLocalMatch(): LocalMatch | null {
  try {
    const raw = localStorage.getItem(LOCAL_MATCH_KEY);
    if (raw === null) return null;
    const match = parseLocalMatch(raw);
    if (!match) clearLocalMatch();
    return match;
  } catch {
    return null;
  }
}

export function clearLocalMatch(): void {
  try {
    localStorage.removeItem(LOCAL_MATCH_KEY);
  } catch {
    // Storage unavailable — nothing was stored.
  }
}
