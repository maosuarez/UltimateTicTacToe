import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { countOpening, type OpeningBalance } from '@ultimate-tricki/game-core';
import type { Player } from '@ultimate-tricki/types';

interface OpeningStore {
  /** Online matches opened minus answered on this device. */
  online: OpeningBalance;
  count: (kind: 'online', side: Player) => void;
}

/** How often the player has moved first, so the next draw can even it out. */
export const useOpeningStore = create<OpeningStore>()(
  devtools(
    persist(
      (set) => ({
        online: 0,
        count: (kind, side) => set((s) => ({ [kind]: countOpening(s[kind], side) })),
      }),
      { name: 'tricki-openings' },
    ),
    { name: 'WebOpeningStore' },
  ),
);
