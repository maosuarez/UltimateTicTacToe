// useBoardKeyboard.ts — Keyboard movement over the 81 cells: one tab stop, and
// the arrow keys move as on a 9×9 grid, across sub-boards. Enter and Space play
// the focused cell because cells are buttons.

import { useState, type FocusEvent, type KeyboardEvent } from 'react';
import type { GameState } from '@ultimate-tricki/types';

interface CellPosition {
  sb: number;
  cell: number;
}

const ARROWS: Record<string, [row: number, col: number]> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};

/** Neighbor of a cell, or the same cell at the edge of the board. */
export function moveOnBoard({ sb, cell }: CellPosition, [rowStep, colStep]: [number, number]): CellPosition {
  const clamp = (n: number): number => Math.min(8, Math.max(0, n));
  const row = clamp(Math.floor(sb / 3) * 3 + Math.floor(cell / 3) + rowStep);
  const col = clamp((sb % 3) * 3 + (cell % 3) + colStep);
  return { sb: Math.floor(row / 3) * 3 + Math.floor(col / 3), cell: (row % 3) * 3 + (col % 3) };
}

function firstPlayable(game: GameState): CellPosition {
  const sb = game.activeSb ?? Math.max(0, game.sb.findIndex((s) => !s.winner));
  return { sb, cell: Math.max(0, game.sb[sb].cells.indexOf(null)) };
}

function cellOf(target: EventTarget): CellPosition | null {
  const [sb, cell] = (target instanceof HTMLElement ? target.dataset.cell : undefined)?.split('-').map(Number) ?? [];
  return sb === undefined ? null : { sb, cell };
}

interface BoardKeyboard {
  tabStop: CellPosition;
  boardProps: {
    onFocus: (e: FocusEvent) => void;
    onBlur: (e: FocusEvent) => void;
    onKeyDown: (e: KeyboardEvent) => void;
  };
}

export function useBoardKeyboard(game: GameState): BoardKeyboard {
  // Only while the focus is on the board: coming back starts at a playable cell.
  const [focused, setFocused] = useState<CellPosition | null>(null);

  return {
    tabStop: focused ?? firstPlayable(game),
    boardProps: {
      onFocus: (e) => setFocused(cellOf(e.target)),
      onBlur: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(null); },
      onKeyDown: (e) => {
        const from = cellOf(e.target);
        if (!from || !(e.key in ARROWS)) return;
        e.preventDefault();
        const to = moveOnBoard(from, ARROWS[e.key]);
        e.currentTarget.querySelector<HTMLElement>(`[data-cell="${to.sb}-${to.cell}"]`)?.focus();
      },
    },
  };
}
