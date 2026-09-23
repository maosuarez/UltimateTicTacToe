// storage.service.ts — the mobile-native storage adapter for local-only data
// (settings, match history), per openspec mobile-native spec's "Native
// Storage Adapter for Mobile" requirement. Backed by AsyncStorage, never
// Tauri IPC or a browser storage API (neither exists in React Native anyway,
// but the spec calls the boundary out explicitly).
//
// Choice of AsyncStorage over on-device SQLite: this data is a small JSON-
// serializable settings blob plus a capped list of recent local matches, with
// no relational queries needed — a key/value store is simpler and avoids
// pulling in a native SQLite binding (extra native-build surface) for a need
// this small. Revisit with SQLite only if match history needs querying/joins
// that outgrow a flat list.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  theme: '@ultimate-tricki/theme',
  language: '@ultimate-tricki/language',
  matchHistory: '@ultimate-tricki/match-history',
} as const;

export type ThemePreference = 'dark' | 'light';
export type LanguagePreference = 'en' | 'es';

export interface LocalMatchRecord {
  id: string;
  playerXName: string;
  playerOName: string;
  result: 'x' | 'o' | 'draw';
  totalMoves: number;
  playedAt: string;
}

const MAX_LOCAL_HISTORY = 50;

export const storageService = {
  async getThemePreference(): Promise<ThemePreference | null> {
    const raw = await AsyncStorage.getItem(KEYS.theme);
    return raw === 'dark' || raw === 'light' ? raw : null;
  },

  async setThemePreference(theme: ThemePreference): Promise<void> {
    await AsyncStorage.setItem(KEYS.theme, theme);
  },

  async getLanguagePreference(): Promise<LanguagePreference | null> {
    const raw = await AsyncStorage.getItem(KEYS.language);
    return raw === 'en' || raw === 'es' ? raw : null;
  },

  async setLanguagePreference(language: LanguagePreference): Promise<void> {
    await AsyncStorage.setItem(KEYS.language, language);
  },

  async getMatchHistory(): Promise<LocalMatchRecord[]> {
    const raw = await AsyncStorage.getItem(KEYS.matchHistory);
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as LocalMatchRecord[]) : [];
    } catch {
      return [];
    }
  },

  async appendMatchHistory(record: LocalMatchRecord): Promise<LocalMatchRecord[]> {
    const existing = await storageService.getMatchHistory();
    const next = [record, ...existing].slice(0, MAX_LOCAL_HISTORY);
    await AsyncStorage.setItem(KEYS.matchHistory, JSON.stringify(next));
    return next;
  },

  async clearMatchHistory(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.matchHistory);
  },
};
