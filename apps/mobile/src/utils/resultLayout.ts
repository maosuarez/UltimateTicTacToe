export interface ResultLayout {
  /** Room for the board; it takes the largest size that fits in it. */
  board: number;
  title: number;
  avatar: number;
  gap: number;
  pad: number;
  /** Height of the rating line, kept even while it is not known. */
  rating: number;
  primary: number;
  secondary: number;
}

const FULL = { title: 50, avatar: 44, gap: 14, pad: 20, rating: 44, primary: 68, secondary: 54 } as const;
/** Short phones: everything stays in view without scrolling. */
const COMPACT = { title: 36, avatar: 36, gap: 6, pad: 6, rating: 34, primary: 60, secondary: 48 } as const;
const BOARD = { max: 272, min: 150 } as const;
/** The quiet row under the buttons, the spaces between them and the line of text. */
const FIXED = 48 + 2 * 8 + 12 + 24;

/** Shares the height of the result between the final board, what happened and the buttons. */
export function resultLayout(width: number, height: number, rated: boolean): ResultLayout {
  const roomFor = (s: typeof FULL | typeof COMPACT): number =>
    height - FIXED - s.primary - s.secondary - 2 * s.pad - Math.round(s.title * 1.2) - s.avatar - (rated ? s.rating + s.gap : 0) - 4 * s.gap;
  const size = roomFor(FULL) >= BOARD.max ? FULL : COMPACT;
  return { ...size, board: Math.max(BOARD.min, Math.min(BOARD.max, width * 0.72, roomFor(size))) };
}
