// settingsStore.ts — persistent user settings (appearance, audio, gameplay,
// accessibility, developer). Ported from apps/desktop/src/stores/settingsStore.ts
// so the web /settings page (ViewSettings port) has full parity with desktop.

import { create } from 'zustand';
import { createJSONStorage, devtools, persist, type StateStorage } from 'zustand/middleware';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import type { TimeControl } from '@ultimate-tricki/types';
import { buildAccentVars, buildRedVars } from '@ultimate-tricki/ui';
import { setAppLanguage } from '../services/i18n';

// Blocked or full storage (private mode, policies) must not break the settings: they then last for the visit.
const safeStorage: StateStorage = {
  getItem: (name) => { try { return localStorage.getItem(name); } catch { return null; } },
  setItem: (name, value) => { try { localStorage.setItem(name, value); } catch { /* keep in memory */ } },
  removeItem: (name) => { try { localStorage.removeItem(name); } catch { /* nothing to remove */ } },
};

interface SettingsState {
  // Appearance
  theme: 'dark' | 'light' | 'system';
  density: 'compact' | 'comfortable' | 'spacious';
  language: 'en' | 'es';
  /** True once the user picked a language; a detected one is not a choice and is re-detected next visit. */
  languageChosen: boolean;
  colorX: string;
  colorO: string;

  // Audio
  volumeMaster: number;
  volumeSfx: number;
  mutedAll: boolean;

  // Gameplay
  showCoordinates: boolean;
  highlightLastMove: boolean;
  confirmResign: boolean;
  /** The first click chooses the cell and the second one plays. */
  confirmMoves: boolean;
  /** Time control of the last local game, reused by Play Now. */
  localTimeControl: TimeControl;

  // Accessibility
  reduceMotion: boolean;

  // Developer
  developerMode: boolean;

  setTheme: (v: SettingsState['theme']) => void;
  setDensity: (v: SettingsState['density']) => void;
  setLanguage: (v: SettingsState['language']) => void;
  /** Applies a language detected from the browser without recording it as a choice. */
  setDetectedLanguage: (v: SettingsState['language']) => void;
  setColorX: (v: string) => void;
  setColorO: (v: string) => void;
  setVolumeMaster: (v: number) => void;
  setVolumeSfx: (v: number) => void;
  setMutedAll: (v: boolean) => void;
  setShowCoordinates: (v: boolean) => void;
  setHighlightLastMove: (v: boolean) => void;
  setConfirmResign: (v: boolean) => void;
  setConfirmMoves: (v: boolean) => void;
  setLocalTimeControl: (v: TimeControl) => void;
  setReduceMotion: (v: boolean) => void;
  setDeveloperMode: (v: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  devtools(
    persist(
      (set) => ({
        theme: 'dark',
        density: 'comfortable',
        language: 'en',
        languageChosen: false,
        colorX: '#3B82F6',
        colorO: '#EF4444',

        volumeMaster: 70,
        volumeSfx: 80,
        mutedAll: false,

        showCoordinates: true,
        highlightLastMove: true,
        confirmResign: true,
        confirmMoves: false,
        localTimeControl: TIME_PRESETS.blitz,

        reduceMotion: false,

        developerMode: false,

        setTheme: (theme) => set({ theme }),
        setDensity: (density) => set({ density }),
        setLanguage: (language) => {
          set({ language, languageChosen: true });
          void setAppLanguage(language);
        },
        setDetectedLanguage: (language) => {
          set({ language });
          void setAppLanguage(language);
        },
        setColorX: (colorX) => set({ colorX }),
        setColorO: (colorO) => set({ colorO }),
        setVolumeMaster: (volumeMaster) => set({ volumeMaster }),
        setVolumeSfx: (volumeSfx) => set({ volumeSfx }),
        setMutedAll: (mutedAll) => set({ mutedAll }),
        setShowCoordinates: (showCoordinates) => set({ showCoordinates }),
        setHighlightLastMove: (highlightLastMove) => set({ highlightLastMove }),
        setConfirmResign: (confirmResign) => set({ confirmResign }),
        setConfirmMoves: (confirmMoves) => set({ confirmMoves }),
        setLocalTimeControl: (localTimeControl) => set({ localTimeControl }),
        setReduceMotion: (reduceMotion) => set({ reduceMotion }),
        setDeveloperMode: (developerMode) => set({ developerMode }),
      }),
      {
        name: 'tricki-web-settings',
        storage: createJSONStorage(() => safeStorage),
        version: 1,
        // Settings saved before the detection existed already hold a language the user lived with: keep it as the choice.
        migrate: (persisted, version) => (version < 1 ? { ...(persisted as object), languageChosen: true } as SettingsState : persisted as SettingsState),
        // The language itself is applied after hydration (see useInitialLanguage): the server HTML is English.
        onRehydrateStorage: () => (state) => {
          // Applies the persisted accent colors directly to <html> so the
          // first paint after reload shows the user's custom Player X/O
          // colors instead of flashing the default blue/red (see
          // useSettingsDomSync, which keeps them in sync on later changes).
          if (state?.colorX && state?.colorO && typeof document !== 'undefined') {
            const rootStyle = document.documentElement.style;
            for (const [name, value] of Object.entries(buildAccentVars(state.colorX))) rootStyle.setProperty(name, value);
            for (const [name, value] of Object.entries(buildRedVars(state.colorO))) rootStyle.setProperty(name, value);
          }
        },
      }
    ),
    { name: 'SettingsStore' }
  )
);
