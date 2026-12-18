import { describe, expect, it } from 'vitest';
import {
  EMPTY_ENGINE_METRICS,
  METRICS_HISTORY_LENGTH,
  averageMoveMs,
  gamesPerMinute,
  pushBounded,
  recordGame,
  recordMove,
  recordTimedOutMoves,
  summarizeAgents,
} from '@/utils/tournamentMetrics';

const T0 = 1_700_000_000_000;

describe('pushBounded', () => {
  it('keeps the newest 300 samples (10 minutes at 2 s)', () => {
    expect(METRICS_HISTORY_LENGTH).toBe(300);
    let items: number[] = [];
    for (let i = 0; i < 310; i++) items = pushBounded(items, i);
    expect(items).toHaveLength(300);
    expect(items[0]).toBe(10);
    expect(items[299]).toBe(309);
  });

  it('does not mutate its input', () => {
    const items = [1, 2];
    expect(pushBounded(items, 3, 2)).toEqual([2, 3]);
    expect(items).toEqual([1, 2]);
  });
});

describe('engine metrics', () => {
  it('aggregates time per move and game duration per agent', () => {
    let m = EMPTY_ENGINE_METRICS;
    m = recordMove(m, 'A', 10, T0);
    m = recordMove(m, 'B', 40, T0 + 10);
    m = recordMove(m, 'A', 30, T0 + 20);
    m = recordGame(m, ['A', 'B'], 6_000, T0 + 6_000);
    m = recordMove(m, 'A', 20, T0 + 6_100);
    m = recordGame(m, ['B', 'A'], 2_000, T0 + 8_000);
    m = recordTimedOutMoves(m, 'A', 2);
    m = recordTimedOutMoves(m, 'B', 0);

    expect(summarizeAgents(m)).toEqual([
      { agentId: 'B', moves: 1, games: 2, avgMoveMs: 40, maxMoveMs: 40, timedOutMoves: 0, avgGameMs: 4_000 },
      { agentId: 'A', moves: 3, games: 2, avgMoveMs: 20, maxMoveMs: 30, timedOutMoves: 2, avgGameMs: 4_000 },
    ]);
    expect(averageMoveMs(m)).toBe(25);
    expect(m.gamesFinished).toBe(2);
  });

  it('computes games per minute since the first activity', () => {
    let m = recordMove(EMPTY_ENGINE_METRICS, 'A', 5, T0);
    expect(gamesPerMinute(m, T0 + 30_000)).toBe(0);
    m = recordGame(m, ['A', 'B'], 10_000, T0 + 10_000);
    m = recordGame(m, ['A', 'B'], 10_000, T0 + 20_000);
    m = recordGame(m, ['A', 'B'], 10_000, T0 + 30_000);
    expect(gamesPerMinute(m, T0 + 60_000)).toBe(3);
    expect(gamesPerMinute(EMPTY_ENGINE_METRICS, T0)).toBe(0);
  });

  it('starts the throughput window at the beginning of the first game when no move was timed', () => {
    const m = recordGame(EMPTY_ENGINE_METRICS, ['A', 'B'], 30_000, T0 + 30_000);
    expect(m.startedAt).toBe(T0);
    expect(gamesPerMinute(m, T0 + 60_000)).toBe(1);
  });

  it('ignores invalid move times and counts a self-play game once per agent', () => {
    let m = recordMove(EMPTY_ENGINE_METRICS, 'A', Number.NaN, T0);
    m = recordMove(m, 'A', -3, T0);
    expect(m).toBe(EMPTY_ENGINE_METRICS);
    m = recordGame(m, ['A', 'A'], 1_000, T0);
    expect(m.agents.A.games).toBe(1);
    expect(averageMoveMs(m)).toBe(0);
  });
});
