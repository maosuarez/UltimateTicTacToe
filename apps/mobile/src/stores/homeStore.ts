import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { BotLevel } from '../services/ai/bots';

export type PlayMode = 'ai' | 'online' | 'local';

interface HomeStore {
  mode: PlayMode;
  botLevel: BotLevel;
  setMode: (mode: PlayMode) => void;
  setBotLevel: (botLevel: BotLevel) => void;
}

/** What is chosen on the home screen, so it is still chosen when the player comes back from a game. */
export const useHomeStore = create<HomeStore>()(
  devtools(
    (set) => ({
      mode: 'ai',
      botLevel: 'medium',
      setMode: (mode) => set({ mode }),
      setBotLevel: (botLevel) => set({ botLevel }),
    }),
    { name: 'MobileHomeStore' }
  )
);
