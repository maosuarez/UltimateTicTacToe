// settingsStore.ts — Zustand store for persistent user settings.
// Persisted to localStorage under 'tricki-settings'.
// All side effects (CSS vars, theme class) are applied in App.tsx via useEffect.

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { setAppLanguage } from '../services/i18n';

interface SettingsState {
  // Apariencia
  theme: 'dark' | 'light' | 'system';
  density: 'compact' | 'comfortable' | 'spacious';
  language: 'en' | 'es';
  colorX: string;
  colorO: string;

  // Audio
  volumeMaster: number;
  volumeSfx: number;
  mutedAll: boolean;

  // Juego
  showCoordinates: boolean;
  highlightLastMove: boolean;
  confirmResign: boolean;
  /** The first click chooses the cell and the second one plays. */
  confirmMoves: boolean;

  // Accesibilidad
  reduceMotion: boolean;

  // Desarrollador
  developerMode: boolean;
  /** The user accepted that Python agents run with their own permissions. */
  pythonAgentsTrusted: boolean;

  // Acciones
  setTheme: (v: SettingsState['theme']) => void;
  setDensity: (v: SettingsState['density']) => void;
  setLanguage: (v: SettingsState['language']) => void;
  setColorX: (v: string) => void;
  setColorO: (v: string) => void;
  setVolumeMaster: (v: number) => void;
  setVolumeSfx: (v: number) => void;
  setMutedAll: (v: boolean) => void;
  setShowCoordinates: (v: boolean) => void;
  setHighlightLastMove: (v: boolean) => void;
  setConfirmResign: (v: boolean) => void;
  setConfirmMoves: (v: boolean) => void;
  setReduceMotion: (v: boolean) => void;
  setDeveloperMode: (v: boolean) => void;
  trustPythonAgents: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  devtools(
    persist(
      (set) => ({
        // Defaults
        theme: 'dark',
        density: 'comfortable',
        language: 'en',
        colorX: '#3B82F6',
        colorO: '#EF4444',

        volumeMaster: 70,
        volumeSfx: 80,
        mutedAll: false,

        showCoordinates: true,
        highlightLastMove: true,
        confirmResign: true,
        confirmMoves: false,

        reduceMotion: false,

        developerMode: false,
        pythonAgentsTrusted: false,

        // Setters
        setTheme: (theme) => set({ theme }),
        setDensity: (density) => set({ density }),
        setLanguage: (language) => {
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
        setReduceMotion: (reduceMotion) => set({ reduceMotion }),
        setDeveloperMode: (developerMode) => set({ developerMode }),
        trustPythonAgents: () => set({ pythonAgentsTrusted: true }),
      }),
      {
        name: 'tricki-settings',
        onRehydrateStorage: () => (state) => {
          if (state?.language) {
            void setAppLanguage(state.language);
          }
        },
      }
    ),
    { name: 'SettingsStore' }
  )
);

