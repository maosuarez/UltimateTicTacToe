import { useEffect, useState } from 'react';
import { Platform, Vibration } from 'react-native';
import type { GameState } from '@ultimate-tricki/types';
import { usePrefsStore } from '../stores/prefsStore';

/** iOS ignores the duration and vibrates for almost half a second, too much for every move. */
export const CAN_VIBRATE = Platform.OS === 'android';
const TICK_MS = 15;

interface Cell { sb: number; cell: number }

/** Turns taps into moves: with "confirm each move" the first tap only chooses the cell. */
export function useMoveInput(game: GameState, onMove: (sb: number, cell: number) => void): { pending: Cell | null; tap: (sb: number, cell: number) => void } {
  const { confirmMoves, vibrate } = usePrefsStore();
  const [pending, setPending] = useState<Cell | null>(null);
  // A choice only holds for the board it was made on.
  useEffect(() => setPending(null), [game, confirmMoves]);

  const tap = (sb: number, cell: number): void => {
    if (confirmMoves && (pending?.sb !== sb || pending.cell !== cell)) {
      setPending({ sb, cell });
      return;
    }
    if (vibrate && CAN_VIBRATE) Vibration.vibrate(TICK_MS);
    onMove(sb, cell);
  };
  return { pending, tap };
}
