// replayRequest.ts — builds the one argument every replay entry point passes.

import { usedSeconds } from '@ultimate-tricki/game-core';
import type { MoveHistory, Player, ScreenName, TerminationReason, TimeControl } from '@ultimate-tricki/types';
import type { MatchMode, MatchResult, RemoteMatch } from '@/types/match.types';
import type { ReplayRequest } from '@/types/replay.types';

/** A match read from the archive: its moves are fetched when the page opens. */
export function storedReplayRequest(match: RemoteMatch, from: ScreenName): ReplayRequest {
  return { match, moves: null, terminationReason: null, timeControl: null, from };
}

export interface FinishedGame {
  history: readonly MoveHistory[];
  playerX: string;
  playerO: string;
  mode: 'local' | 'ai' | 'online' | 'custom_agent';
  gameWinner: Player | 'draw';
  terminationReason: TerminationReason | null;
  timeControl: TimeControl;
  timeX: number;
  timeO: number;
}

const RESULT: Record<Player | 'draw', MatchResult> = { X: 'x_wins', O: 'o_wins', draw: 'draw' };

/** The archive only knows these three modes; a custom agent is stored as 'ai'. */
function archiveMode(mode: FinishedGame['mode']): MatchMode {
  return mode === 'custom_agent' ? 'ai' : mode;
}

let opened = 0;

/**
 * A game that has just ended, replayed from memory so it needs neither an
 * account nor the server's archive. The moves are copied: a rematch reuses the
 * store and must not change a replay that is already open.
 */
export function finishedGameReplayRequest(game: FinishedGame, from: ScreenName, now: Date = new Date()): ReplayRequest {
  const moves = game.history.map((m) => ({ ...m }));
  const durationSeconds = usedSeconds(game.timeControl, { timeX: game.timeX, timeO: game.timeO }, moves.length);
  const iso = now.toISOString();
  opened += 1;
  return {
    match: {
      id: `finished-${now.getTime()}-${opened}`,
      mode: archiveMode(game.mode),
      playerXId: null,
      playerOId: null,
      playerXName: game.playerX,
      playerOName: game.playerO,
      result: RESULT[game.gameWinner],
      totalMoves: moves.length,
      durationSeconds,
      ratingChangeX: 0,
      ratingChangeO: 0,
      startedAt: new Date(now.getTime() - durationSeconds * 1000).toISOString(),
      endedAt: iso,
      createdAt: iso,
    },
    moves,
    terminationReason: game.terminationReason,
    timeControl: game.timeControl,
    from,
  };
}
