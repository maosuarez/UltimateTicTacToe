// Compact, mutable board for the bots' search: nine-bit masks per sub-board, with
// make/undo instead of copies. Rules and scores mirror apps/desktop/src-tauri/src
// (game/rules.rs and agents/minimax.rs); test-vectors/ai-moves.json keeps them equal.
import type { GameState } from '@ultimate-tricki/types';

export interface BotMove {
  sb: number;
  cell: number;
}

/** 0 = X, 1 = O. */
export type Side = 0 | 1;

const FULL = 0b111111111;
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
].map((line) => line.reduce((mask, i) => mask | (1 << i), 0));

/** For every mask, whether it holds a line. */
const HAS_LINE = Array.from({ length: FULL + 1 }, (_, mask) => LINES.some((l) => (mask & l) === l));
const BITS = Array.from({ length: FULL + 1 }, (_, mask) => mask.toString(2).replace(/0/g, '').length);

const WON_BOARD = 100;
const OPEN_PAIR = 10;
const CENTER = 5;
const CENTER_BIT = 1 << 4;

// Score of an undecided sub-board, filled in as positions come up.
const LOCAL_UNKNOWN = 127;
const localScores = new Int8Array((FULL + 1) * (FULL + 1)).fill(LOCAL_UNKNOWN);

function localScore(mine: number, theirs: number): number {
  const key = mine * (FULL + 1) + theirs;
  const known = localScores[key];
  if (known !== LOCAL_UNKNOWN) return known;
  let score = 0;
  for (const line of LINES) {
    if ((theirs & line) === 0 && BITS[mine & line] === 2) score += OPEN_PAIR;
    else if ((mine & line) === 0 && BITS[theirs & line] === 2) score -= OPEN_PAIR;
  }
  if (mine & CENTER_BIT) score += CENTER;
  else if (theirs & CENTER_BIT) score -= CENTER;
  localScores[key] = score;
  return score;
}

export class Position {
  /** Marks of X and of O in each sub-board. */
  private readonly marks: [number[], number[]] = [Array<number>(9).fill(0), Array<number>(9).fill(0)];
  /** Sub-boards won by X and by O. */
  private readonly won: [number, number] = [0, 0];
  /** Sub-boards won or drawn. */
  private decided = 0;
  /** Sub-board to play in; -1 is a free choice. */
  private active = -1;
  turn: Side = 0;

  static from(game: GameState): Position {
    const p = new Position();
    game.sb.forEach((sb, i) => {
      sb.cells.forEach((c, cell) => { if (c) p.marks[c === 'X' ? 0 : 1][i] |= 1 << cell; });
      if (sb.winner) p.decided |= 1 << i;
      if (sb.winner === 'X' || sb.winner === 'O') p.won[sb.winner === 'X' ? 0 : 1] |= 1 << i;
    });
    p.active = game.activeSb !== null && !game.sb[game.activeSb].winner ? game.activeSb : -1;
    p.turn = game.turn === 'X' ? 0 : 1;
    return p;
  }

  clone(): Position {
    const p = new Position();
    p.copyFrom(this);
    return p;
  }

  copyFrom(o: Position): void {
    for (let i = 0; i < 9; i++) {
      this.marks[0][i] = o.marks[0][i];
      this.marks[1][i] = o.marks[1][i];
    }
    this.won[0] = o.won[0];
    this.won[1] = o.won[1];
    this.decided = o.decided;
    this.active = o.active;
    this.turn = o.turn;
  }

  /** Legal moves by sub-board and then cell, coded as sb * 9 + cell. */
  moves(): number[] {
    const out: number[] = [];
    const from = this.active === -1 ? 0 : this.active;
    const to = this.active === -1 ? 8 : this.active;
    for (let sb = from; sb <= to; sb++) {
      if (this.decided & (1 << sb)) continue;
      const taken = this.marks[0][sb] | this.marks[1][sb];
      for (let cell = 0; cell < 9; cell++) if (!(taken & (1 << cell))) out.push(sb * 9 + cell);
    }
    return out;
  }

  /** Plays a legal move and returns what `undo` needs. */
  play(move: number): number {
    const cell = move % 9;
    const sb = (move - cell) / 9;
    const before = this.active;
    const mine = (this.marks[this.turn][sb] |= 1 << cell);
    if (HAS_LINE[mine]) {
      this.won[this.turn] |= 1 << sb;
      this.decided |= 1 << sb;
    } else if ((mine | this.marks[1 - this.turn][sb]) === FULL) {
      this.decided |= 1 << sb;
    }
    this.active = this.decided & (1 << cell) ? -1 : cell;
    this.turn = this.turn === 0 ? 1 : 0;
    return before;
  }

  undo(move: number, before: number): void {
    const cell = move % 9;
    const sb = (move - cell) / 9;
    this.turn = this.turn === 0 ? 1 : 0;
    this.marks[this.turn][sb] &= ~(1 << cell);
    // The sub-board was still open, or the move would not have been legal.
    this.won[this.turn] &= ~(1 << sb);
    this.decided &= ~(1 << sb);
    this.active = before;
  }

  /** The winning side, 'draw', or null while the game is on. */
  result(): Side | 'draw' | null {
    if (HAS_LINE[this.won[0]]) return 0;
    if (HAS_LINE[this.won[1]]) return 1;
    return this.decided === FULL ? 'draw' : null;
  }

  /** Tactical score of an unfinished game for the side to move. */
  evaluate(): number {
    const me = this.turn;
    const opp = 1 - me;
    let score = WON_BOARD * (BITS[this.won[me]] - BITS[this.won[opp]]);
    for (let sb = 0; sb < 9; sb++) {
      if (!(this.decided & (1 << sb))) score += localScore(this.marks[me][sb], this.marks[opp][sb]);
    }
    return score;
  }
}

export const toMove = (move: number): BotMove => ({ sb: Math.floor(move / 9), cell: move % 9 });
