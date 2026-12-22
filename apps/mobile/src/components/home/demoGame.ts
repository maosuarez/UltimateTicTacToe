import type { MoveHistory } from '@ultimate-tricki/types';

// [sub-board, cell] of each move, X first. X wins the game with the last one.
const MOVES: ReadonlyArray<readonly [number, number]> = [
  [8, 4], [4, 2], [2, 0], [0, 4], [4, 3], [3, 1], [1, 2], [2, 3], [3, 8],
  [8, 0], [0, 1], [1, 5], [5, 5], [5, 6], [6, 6], [6, 7], [7, 7], [7, 4],
  [4, 6], [6, 1], [1, 0], [0, 0], [0, 5], [5, 7], [7, 8], [8, 2], [2, 2],
  [2, 5], [5, 3], [3, 0], [0, 8], [8, 1], [1, 4], [4, 1], [1, 6], [6, 4],
  [4, 0], [0, 3], [3, 2], [2, 4], [7, 6],
];

export const DEMO_GAME: MoveHistory[] = MOVES.map(([sb, cell], i) => ({ n: i + 1, by: i % 2 === 0 ? 'X' : 'O', sb, cell }));
