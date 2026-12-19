import { usedSeconds } from '@ultimate-tricki/game-core';
import { useGameStore } from '../stores/gameStore';
import { useEndedAt } from './useMatchEnd';
import { boardsWon, matchSeconds } from '../utils/matchSummary';
import type { MatchStatsData } from '../components/result/MatchStats';

/** Figures of the finished game for the result summary; null while it is on. */
export function useResultStats(): MatchStatsData | null {
  const { game, gameWinner, mode, timeX, timeO, timeControl, startedAt } = useGameStore();
  const endedAtMs = useEndedAt();
  if (gameWinner === null || endedAtMs === null) return null;
  const boards = boardsWon(game);
  // A time-limited online match can be resumed on another phone, so its clocks are the fuller record.
  const durationSeconds = mode === 'online' && !timeControl.unlimited
    ? usedSeconds(timeControl, { timeX, timeO }, game.history.length)
    : matchSeconds(startedAt, endedAtMs);
  return { moves: game.history.length, boardsX: boards.x, boardsO: boards.o, durationSeconds };
}
