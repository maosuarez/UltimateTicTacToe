// Pure board sizing. Everything that eats width or height inside the board is a
// constant here, so the cell size can be derived exactly (integer points).
export const BOARD_BORDER = 1;
export const BOARD_PAD = 3;
export const SB_GAP = 5;
export const SB_BORDER = 1;
export const SB_PAD = 1;
export const CELL_GAP = 2;
export const CELL_BORDER = 1;
export const MAX_BOARD = 520;

// 3 cells per sub-board, 3 sub-boards: width not used by cells.
const FIXED = 2 * (BOARD_BORDER + BOARD_PAD) + 2 * SB_GAP + 6 * (SB_BORDER + SB_PAD) + 6 * CELL_GAP;

export interface BoardLayout {
  /** Side of the whole board. */
  board: number;
  /** Side of one sub-board. */
  sub: number;
  /** Side of one cell, border included. */
  cell: number;
}

/** Smallest cell the screen width allows to shrink to: 36 from 390 wide, 33 below. */
export function minCellFor(screenWidth: number): number {
  return screenWidth >= 390 ? 36 : 33;
}

export function layoutForCell(cell: number): BoardLayout {
  const sub = 3 * cell + 2 * CELL_GAP + 2 * (SB_BORDER + SB_PAD);
  return { board: 3 * sub + 2 * SB_GAP + 2 * (BOARD_BORDER + BOARD_PAD), sub, cell };
}

interface Input {
  screenWidth: number;
  screenHeight: number;
  /** Width the screen keeps for itself (padding, side insets). */
  chromeWidth: number;
  /** Height the screen keeps for itself (insets, header, player bars, tab bar, actions). */
  chromeHeight: number;
}

/**
 * Width and height both limit the board, but the cell never drops below the
 * minimum: when height is the limit the board keeps its minimum size and the
 * screen scrolls vertically instead.
 */
export function computeBoardLayout({ screenWidth, screenHeight, chromeWidth, chromeHeight }: Input): BoardLayout {
  const cellFor = (side: number): number => Math.floor((side - FIXED) / 9);
  const byWidth = cellFor(Math.min(screenWidth - chromeWidth, MAX_BOARD));
  const byHeight = cellFor(screenHeight - chromeHeight);
  const cell = Math.max(Math.min(byWidth, byHeight), Math.min(byWidth, minCellFor(screenWidth)));
  return layoutForCell(Math.max(cell, 1));
}
