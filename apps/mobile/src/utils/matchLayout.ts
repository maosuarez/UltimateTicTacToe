import { computeBoardLayout, type BoardLayout } from './boardLayout';

/** Space the match view keeps at each side of the board. */
const SIDE = 6;
const FULL = { card: 76, gap: 10, dock: 68, pad: 8 } as const;
/** Phones where the board at its full size leaves no height for the full bars. */
const COMPACT = { card: 56, gap: 6, dock: 56, pad: 4 } as const;
/** Least height that fits a chat message beside a card, not over it. */
const MIN_BUBBLE_ROOM = 56;

export interface MatchLayout {
  board: BoardLayout;
  card: number;
  gap: number;
  dock: number;
  pad: number;
  chrome: { width: number; height: number };
  /** Free height above the rival's card, and the same below mine; 0 when a message does not fit there. */
  bubbleRoom: number;
}

/** Shares the height of a match between the board, the two player cards and the bottom bar. The board comes first. */
export function matchLayout(width: number, height: number): MatchLayout {
  const wide = computeBoardLayout({ screenWidth: width, screenHeight: height, chromeWidth: 2 * SIDE, chromeHeight: 0 }).board;
  const barsOf = (s: typeof FULL | typeof COMPACT): number => 2 * (s.card + s.gap) + s.dock + 2 * s.pad;
  const size = wide + barsOf(FULL) <= height ? FULL : COMPACT;
  const chrome = { width: 2 * SIDE, height: barsOf(size) };
  const board = computeBoardLayout({ screenWidth: width, screenHeight: height, chromeWidth: chrome.width, chromeHeight: chrome.height });
  const room = Math.floor((height - board.board - chrome.height) / 2);
  return { ...size, board, chrome, bubbleRoom: room >= MIN_BUBBLE_ROOM ? room : 0 };
}
