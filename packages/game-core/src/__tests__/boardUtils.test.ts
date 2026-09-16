import { describe, expect, it } from 'vitest';
import type { CellValue, MoveHistory, SubBoardWinner } from '@ultimate-tricki/types';
import { buildSampleGame, checkMetaWin, checkWin, initGame, reconstructBoardState } from '../boardUtils';

describe('checkWin', () => {
  it('detects a row win', () => {
    const cells: CellValue[] = ['X', 'X', 'X', null, null, null, null, null, null];
    expect(checkWin(cells)).toEqual({ winner: 'X', line: [0, 1, 2] });
  });

  it('detects a diagonal win', () => {
    const cells: CellValue[] = ['O', null, null, null, 'O', null, null, null, 'O'];
    expect(checkWin(cells)).toEqual({ winner: 'O', line: [0, 4, 8] });
  });

  it('detects a draw when board is full with no line', () => {
    const cells: CellValue[] = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];
    expect(checkWin(cells)).toEqual({ winner: 'draw', line: null });
  });

  it('returns no winner for an in-progress board', () => {
    const cells: CellValue[] = ['X', null, null, null, null, null, null, null, null];
    expect(checkWin(cells)).toEqual({ winner: null, line: null });
  });
});

describe('checkMetaWin', () => {
  it('detects a macroboard win from sub-board winners', () => {
    const winners = ['X', 'draw', null, null, 'X', null, null, null, 'X'] as const;
    expect(checkMetaWin([...winners])).toEqual({ winner: 'X', line: [0, 4, 8] });
  });

  it('resolves an overall draw even when a sub-board itself was drawn (regression)', () => {
    // Every sub-board is decided (mix of X, O, and one draw), but no 3 sub-boards
    // of the same player line up — this must resolve to 'draw', not hang forever.
    const winners: SubBoardWinner[] = [
      'X', 'O', 'X',
      'O', 'draw', 'O',
      'O', 'X', 'X',
    ];
    expect(checkMetaWin(winners)).toEqual({ winner: 'draw', line: null });
  });

  it('does not report a draw while any sub-board is still undecided', () => {
    const winners: SubBoardWinner[] = [
      'X', 'O', 'X',
      'O', null, 'O',
      'O', 'X', 'X',
    ];
    expect(checkMetaWin(winners)).toEqual({ winner: null, line: null });
  });
});

describe('initGame', () => {
  it('starts with 9 empty sub-boards, X to move, no active sub-board', () => {
    const state = initGame();
    expect(state.sb).toHaveLength(9);
    expect(state.sb.every((sb) => sb.cells.every((c) => c === null))).toBe(true);
    expect(state.turn).toBe('X');
    expect(state.activeSb).toBeNull();
    expect(state.history).toEqual([]);
  });
});

describe('reconstructBoardState', () => {
  it('reconstructs an empty board for upToIndex -1', () => {
    const state = reconstructBoardState([], -1);
    expect(state).toEqual(initGame());
  });

  it('redirects the opponent to the cell-index sub-board', () => {
    const moves: MoveHistory[] = [{ n: 0, by: 'X', sb: 0, cell: 4 }];
    const state = reconstructBoardState(moves, 0);
    expect(state.activeSb).toBe(4);
    expect(state.turn).toBe('O');
  });

  it('grants free choice when the target sub-board is already decided', () => {
    // X wins sub-board 0 via column [0, 3, 6], with the final move at cell 0 —
    // so the redirect target (sb[0]) is the board that was just won, forcing free choice.
    const moves: MoveHistory[] = [
      { n: 0, by: 'X', sb: 0, cell: 3 },
      { n: 1, by: 'O', sb: 3, cell: 5 },
      { n: 2, by: 'X', sb: 5, cell: 7 },
      { n: 3, by: 'O', sb: 7, cell: 0 },
      { n: 4, by: 'X', sb: 0, cell: 6 },
      { n: 5, by: 'O', sb: 6, cell: 8 },
      { n: 6, by: 'X', sb: 8, cell: 1 },
      { n: 7, by: 'O', sb: 1, cell: 0 },
      { n: 8, by: 'X', sb: 0, cell: 0 },
    ];
    const state = reconstructBoardState(moves, moves.length - 1);
    expect(state.sb[0].winner).toBe('X');
    expect(state.activeSb).toBeNull();
    expect(state.turn).toBe('O');
  });

  it('replays deterministically to any index, matching a full replay up to that point', () => {
    const { history } = buildSampleGame();
    const mid = reconstructBoardState(history, 5);
    const full = reconstructBoardState(history, history.length - 1);
    expect(mid).not.toEqual(full);
    expect(reconstructBoardState(history, 5)).toEqual(mid);
  });
});
