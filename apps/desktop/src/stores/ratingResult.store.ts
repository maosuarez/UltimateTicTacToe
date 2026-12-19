import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { RatingResult } from '@ultimate-tricki/game-core';

interface RatingResultStore {
  /** Match the result belongs to; null when it never had a stored match. */
  matchId: string | null;
  result: RatingResult | null;
  begin: (matchId: string | null, result: RatingResult) => void;
  /** Ignored unless `matchId` is still the match being shown: a late answer from an earlier match must not appear. */
  resolve: (matchId: string, result: RatingResult) => void;
  clear: () => void;
}

export const useRatingResultStore = create<RatingResultStore>()(
  devtools(
    (set, get) => ({
      matchId: null,
      result: null,
      begin: (matchId, result) => set({ matchId, result }),
      resolve: (matchId, result) => {
        if (get().matchId === matchId) set({ result });
      },
      clear: () => set({ matchId: null, result: null }),
    }),
    { name: 'RatingResultStore' },
  ),
);
