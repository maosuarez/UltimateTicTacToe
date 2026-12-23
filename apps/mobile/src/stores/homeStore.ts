import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { Player } from '@ultimate-tricki/types';
import type { BotLevel } from '../services/ai/bots';

export type PlayMode = 'ai' | 'online' | 'local';
/** The two times that start a match at once, or the screen where everything is chosen. */
export type OnlineChoice = 'blitz' | 'rapid' | 'custom';

interface HomeStore {
  mode: PlayMode;
  botLevel: BotLevel;
  onlineChoice: OnlineChoice;
  /** As typed; empty means the default name. */
  localNames: Record<Player, string>;
  setMode: (mode: PlayMode) => void;
  setBotLevel: (botLevel: BotLevel) => void;
  setOnlineChoice: (onlineChoice: OnlineChoice) => void;
  setLocalName: (player: Player, name: string) => void;
}

/** What is chosen on the home screen, so it is still chosen when the player comes back from a game. */
export const useHomeStore = create<HomeStore>()(
  devtools(
    (set) => ({
      mode: 'ai',
      botLevel: 'medium',
      onlineChoice: 'blitz',
      localNames: { X: '', O: '' },
      setMode: (mode) => set({ mode }),
      setBotLevel: (botLevel) => set({ botLevel }),
      setOnlineChoice: (onlineChoice) => set({ onlineChoice }),
      setLocalName: (player, name) => set((s) => ({ localNames: { ...s.localNames, [player]: name } })),
    }),
    { name: 'MobileHomeStore' }
  )
);
