import { describe, expect, it } from 'vitest';
import type { GameState, TournamentReplayMove } from '@ultimate-tricki/types';
import { gameEngineService } from '@/services/game-engine.service';
import { buildReplayFrames } from '@/utils/replayFrames';

/** Plays a deterministic pseudo-random legal game (LCG) and records the moves. */
function playGame(seed: number): { moves: TournamentReplayMove[]; states: GameState[] } {
  let rng = seed;
  const nextInt = (n: number): number => {
    rng = (rng * 1664525 + 1013904223) % 4294967296;
    return rng % n;
  };
  let state = gameEngineService.initGame();
  const moves: TournamentReplayMove[] = [];
  const states: GameState[] = [];
  for (;;) {
    const legal: { sb: number; cell: number }[] = [];
    for (let sb = 0; sb < 9; sb++) {
      for (let cell = 0; cell < 9; cell++) {
        if (gameEngineService.validateMove(state, sb, cell, null)) legal.push({ sb, cell });
      }
    }
    if (legal.length === 0) break;
    const pick = legal[nextInt(legal.length)];
    const player = state.turn;
    const res = gameEngineService.applyMove(state, pick.sb, pick.cell);
    state = res.nextState;
    moves.push({ ...pick, player });
    states.push(state);
    if (res.gameWinner !== null) break;
  }
  return { moves, states };
}

describe('buildReplayFrames', () => {
  it('returns only the empty board for an empty move list', () => {
    const frames = buildReplayFrames([]);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toMatchObject({ moveNumber: 0, move: null });
    expect(frames[0].board.sb.every((s) => s.cells.every((c) => c === null))).toBe(true);
    expect(frames[0].board.turn).toBe('X');
  });

  it('yields moves + 1 frames, numbered 0..n, each carrying its move', () => {
    const { moves } = playGame(7);
    const frames = buildReplayFrames(moves);
    expect(frames).toHaveLength(moves.length + 1);
    expect(frames.map((f) => f.moveNumber)).toEqual(Array.from({ length: moves.length + 1 }, (_, i) => i));
    frames.slice(1).forEach((f, i) => expect(f.move).toEqual(moves[i]));
  });

  it.each([1, 7, 42])('reproduces every board of a full legal game (seed %i)', (seed) => {
    const { moves, states } = playGame(seed);
    const frames = buildReplayFrames(moves);
    states.forEach((state, i) => {
      const { board } = frames[i + 1];
      expect(board.sb).toEqual(state.sb);
      expect(board.turn).toBe(state.turn);
      expect(board.activeSb).toBe(state.activeSb);
      expect(board.lastMove).toEqual(state.lastMove);
    });
  });

  it('marks exactly the last move on each frame and places one mark per move', () => {
    const { moves } = playGame(3);
    buildReplayFrames(moves).forEach((f, i) => {
      const marks = f.board.sb.reduce((n, s) => n + s.cells.filter((c) => c !== null).length, 0);
      expect(marks).toBe(i);
      expect(f.board.lastMove).toEqual(f.move === null ? null : { sb: f.move.sb, cell: f.move.cell });
    });
  });

  it('does not throw on an illegal move; it is skipped', () => {
    const frames = buildReplayFrames([
      { sb: 0, cell: 0, player: 'X' },
      { sb: 0, cell: 0, player: 'O' },
    ]);
    expect(frames).toHaveLength(3);
    expect(frames[2].board.sb[0].cells.filter((c) => c !== null)).toHaveLength(1);
  });
});
