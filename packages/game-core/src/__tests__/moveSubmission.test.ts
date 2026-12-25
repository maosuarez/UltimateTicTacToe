import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OnlineMoveResult } from '@ultimate-tricki/types';
import { MOVE_GIVE_UP_MS, submitMoveInOrder } from '../moveSubmission';

const stored = (moveCount: number): OnlineMoveResult => ({ ok: true, moveCount, nextTurn: 'X', timeRemainingX: 1, timeRemainingO: 1, subWinner: null, gameOver: false, winner: null });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('submitMoveInOrder', () => {
  it('sends once a move that is accepted', async () => {
    const submit = vi.fn(async () => stored(3));
    expect(await submitMoveInOrder({ moveNumber: 3, storedMoves: () => 2, submit })).toMatchObject({ moveCount: 3 });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('waits for news of the previous move instead of asking too early', async () => {
    let known = 2;
    const submit = vi.fn(async () => stored(4));
    const result = submitMoveInOrder({ moveNumber: 4, storedMoves: () => known, submit });
    await vi.advanceTimersByTimeAsync(500);
    expect(submit).not.toHaveBeenCalled();
    known = 3;
    await vi.advanceTimersByTimeAsync(100);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(await result).toMatchObject({ moveCount: 4 });
  });

  it('asks anyway when the news never comes', async () => {
    const submit = vi.fn(async () => stored(4));
    const result = submitMoveInOrder({ moveNumber: 4, storedMoves: () => 0, submit });
    await vi.advanceTimersByTimeAsync(1100);
    expect(await result).toMatchObject({ moveCount: 4 });
  });

  it('sends it again while the server lacks the move it answers', async () => {
    const submit = vi.fn<() => Promise<OnlineMoveResult>>()
      .mockRejectedValueOnce({ message: 'INVALID_TURN' })
      .mockResolvedValueOnce({ ok: false, moveCount: 2 })
      .mockResolvedValueOnce(stored(4));
    const result = submitMoveInOrder({ moveNumber: 4, storedMoves: () => 3, submit });
    await vi.runAllTimersAsync();
    expect(await result).toMatchObject({ ok: true, moveCount: 4 });
    expect(submit).toHaveBeenCalledTimes(3);
  });

  it('is done when an earlier try was stored but its answer was lost', async () => {
    const submit = vi.fn<() => Promise<OnlineMoveResult>>().mockRejectedValueOnce(new TypeError('network')).mockResolvedValueOnce({ ok: false, moveCount: 4 });
    const result = submitMoveInOrder({ moveNumber: 4, storedMoves: () => 3, submit });
    await vi.runAllTimersAsync();
    expect(await result).toBeNull();
  });

  it.each(['MATCH_FINISHED', 'TIME_EXPIRED', 'NOT_A_PARTICIPANT'])('does not insist after %s', async (message) => {
    const submit = vi.fn(async () => { throw { message }; });
    await expect(submitMoveInOrder({ moveNumber: 4, storedMoves: () => 3, submit })).rejects.toEqual({ message });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('gives up after a minute', async () => {
    const start = Date.now();
    const result = expect(submitMoveInOrder({ moveNumber: 4, storedMoves: () => 0, submit: async () => { throw { message: 'INVALID_TURN' }; } })).rejects.toEqual({ message: 'INVALID_TURN' });
    await vi.runAllTimersAsync();
    await result;
    expect(Date.now() - start).toBeLessThanOrEqual(MOVE_GIVE_UP_MS);
  });
});
