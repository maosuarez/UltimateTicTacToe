import { beforeEach, describe, expect, it } from 'vitest';
import { buildSampleGame } from '@ultimate-tricki/game-core';
import type { RemoteMatch } from '@/types/match.types';
import { useReplayStore } from '../replayStore';

const { history } = buildSampleGame();
const meta: RemoteMatch = {
  id: 'm1', mode: 'local', playerXId: 'u1', playerOId: null, playerXName: 'A', playerOName: 'B',
  result: 'x_wins', totalMoves: history.length, durationSeconds: 60, ratingChangeX: 0, ratingChangeO: 0,
  startedAt: '2026-09-01T00:00:00Z', endedAt: '2026-09-01T00:01:00Z', createdAt: '2026-09-01T00:01:00Z',
};
const filled = (): number => {
  const board = useReplayStore.getState().currentBoardState;
  return board ? board.sb.reduce((n, s) => n + s.cells.filter((c) => c !== null).length, 0) : -1;
};

beforeEach(() => {
  useReplayStore.getState().loadReplay('m1', meta, history);
});

describe('replayStore stepping', () => {
  it('moves forward exactly one move at a time to the end', () => {
    for (let i = 0; i < history.length; i++) {
      useReplayStore.getState().goToNext();
      expect(useReplayStore.getState().currentMoveIndex).toBe(i);
      expect(filled()).toBe(i + 1);
      const last = useReplayStore.getState().currentBoardState?.lastMove;
      expect(last).toEqual({ sb: history[i].sb, cell: history[i].cell });
    }
    useReplayStore.getState().goToNext();
    expect(useReplayStore.getState().currentMoveIndex).toBe(history.length - 1);
  });

  it('moves backward one move at a time to the empty board', () => {
    useReplayStore.getState().goToEnd();
    for (let i = history.length - 2; i >= -1; i--) {
      useReplayStore.getState().goToPrevious();
      expect(useReplayStore.getState().currentMoveIndex).toBe(i);
      expect(filled()).toBe(i + 1);
    }
  });
});
