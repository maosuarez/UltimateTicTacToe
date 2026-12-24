'use client';

import { useEffect, useState } from 'react';
import type { GameState } from '@ultimate-tricki/types';
import { useSettingsStore } from '@/stores/settingsStore';

export interface CellRef { sb: number; cell: number }

/** Turns clicks into moves: with "confirm each move" the first one only chooses the cell. */
export function useMoveInput(game: GameState, onMove: (sb: number, cell: number) => void): { pending: CellRef | null; play: (sb: number, cell: number) => void } {
  const confirmMoves = useSettingsStore((s) => s.confirmMoves);
  const [pending, setPending] = useState<CellRef | null>(null);
  // A choice only holds for the board it was made on.
  useEffect(() => setPending(null), [game, confirmMoves]);

  const play = (sb: number, cell: number): void => {
    if (confirmMoves && (pending?.sb !== sb || pending.cell !== cell)) setPending({ sb, cell });
    else onMove(sb, cell);
  };
  return { pending, play };
}
