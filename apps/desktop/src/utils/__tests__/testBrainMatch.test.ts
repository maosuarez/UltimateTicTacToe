import { describe, expect, it } from 'vitest';
import type { GameState } from '@ultimate-tricki/types';
import { initGame } from '@ultimate-tricki/game-core';
import type { AgentMove } from '@/types/agent';
import { gameEngineService } from '@/services/game-engine.service';
import { MAX_MOVES, resultLabel, runTestMatch } from '@/utils/testBrainMatch';

const noPause = (): Promise<void> => Promise.resolve();

/** Collects what the caller would render, so a test can assert the visible sequence. */
function recorder() {
  const states: GameState[] = [];
  const numbers: number[] = [];
  return {
    states,
    numbers,
    onMove: (state: GameState, moveNumber: number): void => {
      states.push(state);
      numbers.push(moveNumber);
    },
  };
}

/** Always plays the first legal move — a stand-in for either side. */
const firstLegal = (state: GameState): Promise<AgentMove> =>
  Promise.resolve(gameEngineService.getLegalMoves(state)[0]);

describe('runTestMatch', () => {
  it('alternates the two movers and reports every move to the caller', async () => {
    const seen: Array<'brain' | 'opponent'> = [];
    const rec = recorder();

    const outcome = await runTestMatch(
      {
        brain: (s) => {
          seen.push('brain');
          return firstLegal(s);
        },
        opponent: (s) => {
          seen.push('opponent');
          return firstLegal(s);
        },
      },
      { onMove: rec.onMove, cancelled: () => false, pause: noPause },
    );

    expect(outcome.kind).toBe('finished');
    // Blue moves first, then they strictly alternate.
    expect(seen[0]).toBe('brain');
    expect(seen.every((who, i) => who === (i % 2 === 0 ? 'brain' : 'opponent'))).toBe(true);
    // Every move was surfaced, numbered from 1, and the board really advanced.
    expect(rec.numbers).toEqual(rec.numbers.map((_, i) => i + 1));
    expect(rec.states.length).toBe(seen.length);
    expect(rec.states[0].history).toHaveLength(1);
  });

  it('plays only legal moves and ends with a real result', async () => {
    const rec = recorder();
    const outcome = await runTestMatch(
      { brain: firstLegal, opponent: firstLegal },
      { onMove: rec.onMove, cancelled: () => false, pause: noPause },
    );

    expect(outcome).toEqual({
      kind: 'finished',
      message: expect.stringMatching(/wins|draw/),
      key: expect.stringMatching(/^builder\.lab\.(brainWins|opponentWins|draw)$/),
    });
    // Replaying the recorded history from scratch must reproduce the final board.
    const final = rec.states[rec.states.length - 1];
    let replayed = initGame();
    for (const move of final.history) {
      const applied = gameEngineService.applyMove(replayed, move.sb, move.cell);
      expect(applied.isValid).toBe(true);
      replayed = applied.nextState;
    }
    expect(replayed.sb).toEqual(final.sb);
    expect(rec.states.length).toBeLessThanOrEqual(MAX_MOVES);
  });

  it('stops without applying anything once cancelled', async () => {
    const rec = recorder();
    let calls = 0;
    const outcome = await runTestMatch(
      { brain: firstLegal, opponent: firstLegal },
      {
        onMove: rec.onMove,
        // Cancel after the first move has been applied.
        cancelled: () => ++calls > 2,
        pause: noPause,
      },
    );

    expect(outcome).toEqual({ kind: 'cancelled' });
    expect(rec.states.length).toBe(1);
  });

  it('ends the match instead of throwing when a mover returns an illegal move', async () => {
    const rec = recorder();
    const outcome = await runTestMatch(
      { brain: () => Promise.resolve({ sb: 0, cell: 0 }), opponent: () => Promise.resolve({ sb: 0, cell: 0 }) },
      { onMove: rec.onMove, cancelled: () => false, pause: noPause },
    );

    // Blue takes (0,0) legally; Red is then forced to sub-board 0 and repeats it.
    expect(outcome).toEqual({ kind: 'finished', message: 'That move was not legal, so the match stopped.', key: 'builder.lab.illegalMove' });
    expect(rec.states.length).toBe(1);
  });

  it('propagates an error raised by a mover', async () => {
    const rec = recorder();
    await expect(
      runTestMatch(
        { brain: () => Promise.reject(new Error('desktop only')), opponent: firstLegal },
        { onMove: rec.onMove, cancelled: () => false, pause: noPause },
      ),
    ).rejects.toThrow('desktop only');
  });
});

describe('resultLabel', () => {
  it('names the winner from the learner’s point of view', () => {
    expect(resultLabel('X')).toMatch(/Your brain/);
    expect(resultLabel('O')).toMatch(/opponent/);
    expect(resultLabel('draw')).toMatch(/draw/);
  });
});
