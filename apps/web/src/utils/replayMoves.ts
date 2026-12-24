import type { MoveHistory } from '@ultimate-tricki/types';

const SUB_BOARD_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;

/** "A1".."I9": the sub-board letter and the cell number of a move. */
export function moveLabel(move: MoveHistory): string {
  return `${SUB_BOARD_LABELS[move.sb]}${move.cell + 1}`;
}

export interface MovePair {
  n: number;
  xMove: MoveHistory | null;
  oMove: MoveHistory | null;
}

/** Moves grouped by round: X's move and, when there is one, O's answer. */
export function buildMovePairs(moves: MoveHistory[]): MovePair[] {
  const pairs: MovePair[] = [];
  let i = 0;
  let pairN = 1;

  while (i < moves.length) {
    const current = moves[i];
    if (current.by === 'X') {
      const next = moves[i + 1];
      pairs.push({
        n: pairN++,
        xMove: current,
        oMove: next?.by === 'O' ? next : null,
      });
      i += next?.by === 'O' ? 2 : 1;
    } else {
      pairs.push({ n: pairN++, xMove: null, oMove: current });
      i += 1;
    }
  }

  return pairs;
}
