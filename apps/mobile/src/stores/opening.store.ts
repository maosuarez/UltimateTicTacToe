import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { countOpening, type OpeningBalance } from '@ultimate-tricki/game-core';
import type { Player } from '@ultimate-tricki/types';
import { storageService } from '../services/storage.service';

interface OpeningStore {
  /** Matches opened minus answered on this phone: online, and against bots. */
  online: OpeningBalance;
  ai: OpeningBalance;
  /** Reads what was saved on this phone. */
  load: () => Promise<void>;
  count: (kind: 'online' | 'ai', side: Player) => void;
}

/** How often the player has moved first, so the next draw can even it out. */
export const useOpeningStore = create<OpeningStore>()(
  devtools(
    (set, get) => ({
      online: 0,
      ai: 0,
      load: async () => set(await storageService.getOpenings()),
      count: (kind, side) => {
        set((s) => ({ [kind]: countOpening(s[kind], side) }));
        const { online, ai } = get();
        void storageService.setOpenings({ online, ai }).catch((err: unknown) => console.warn('[openings] not saved:', err));
      },
    }),
    { name: 'MobileOpeningStore' }
  )
);
