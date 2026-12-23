import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { storageService } from '../services/storage.service';
import { DEFAULT_GAME_PREFS, type GamePrefs } from '../utils/gamePrefs';

interface PrefsStore extends GamePrefs {
  /** Reads what was saved on this phone. */
  load: () => Promise<void>;
  setPref: <K extends keyof GamePrefs>(key: K, value: GamePrefs[K]) => void;
}

/** How this phone plays: kept between games and sessions. */
export const usePrefsStore = create<PrefsStore>()(
  devtools(
    (set, get) => ({
      ...DEFAULT_GAME_PREFS,
      load: async () => set(await storageService.getGamePrefs()),
      setPref: (key, value) => {
        set({ [key]: value });
        const { vibrate, confirmMoves, confirmResign, highlightLastMove, reduceMotion, colorX, colorO } = get();
        void storageService.setGamePrefs({ vibrate, confirmMoves, confirmResign, highlightLastMove, reduceMotion, colorX, colorO }).catch((err: unknown) => console.warn('[prefs] not saved:', err));
      },
    }),
    { name: 'MobilePrefsStore' }
  )
);
