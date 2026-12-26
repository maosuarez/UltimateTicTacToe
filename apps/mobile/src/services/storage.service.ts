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
import { parseGamePrefs, type GamePrefs } from '../utils/gamePrefs';

const KEYS = {
  theme: '@ultimate-tricki/theme',
  language: '@ultimate-tricki/language',
  matchHistory: '@ultimate-tricki/match-history',
  gamePrefs: '@ultimate-tricki/game-prefs',
  liveMatch: '@ultimate-tricki/live-match',
  openings: '@ultimate-tricki/openings',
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
  // Added later: records saved before them lack all of these.
  /** Id of the same match in the cloud, so History lists it once. */
  cloudId?: string;
  mode?: 'local' | 'online' | 'ai';
  /** Not in local games: the side this phone's player had. */
  mySide?: 'X' | 'O';
  /** Account that played it (null: a guest); lets History keep other accounts' matches neutral. */
  ownerId?: string | null;
}

const MAX_LOCAL_HISTORY = 50;

const isResult = (v: unknown): v is LocalMatchRecord['result'] => v === 'x' || v === 'o' || v === 'draw';

/** Reads one stored entry; null when the required fields are missing, optional ones are dropped when malformed. */
function parseLocalMatch(raw: unknown): LocalMatchRecord | null {
  if (raw === null || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.playerXName !== 'string' || typeof r.playerOName !== 'string') return null;
  if (!isResult(r.result) || typeof r.totalMoves !== 'number' || typeof r.playedAt !== 'string') return null;
  const record: LocalMatchRecord = {
    id: r.id, playerXName: r.playerXName, playerOName: r.playerOName, result: r.result, totalMoves: r.totalMoves, playedAt: r.playedAt,
  };
  if (typeof r.cloudId === 'string') record.cloudId = r.cloudId;
  if (r.mode === 'local' || r.mode === 'online' || r.mode === 'ai') record.mode = r.mode;
  if (r.mySide === 'X' || r.mySide === 'O') record.mySide = r.mySide;
  if (typeof r.ownerId === 'string' || r.ownerId === null) record.ownerId = r.ownerId;
  return record;
}

/** Stored entries as they are, so a write never drops one this version cannot read. */
async function readRaw(): Promise<unknown[]> {
  const raw = await AsyncStorage.getItem(KEYS.matchHistory);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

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

  /** Only what was stored and can be read; the caller has the defaults. */
  async getGamePrefs(): Promise<Partial<GamePrefs>> {
    try {
      return parseGamePrefs(JSON.parse((await AsyncStorage.getItem(KEYS.gamePrefs)) ?? '{}'));
    } catch {
      return {};
    }
  },

  async setGamePrefs(prefs: GamePrefs): Promise<void> {
    await AsyncStorage.setItem(KEYS.gamePrefs, JSON.stringify(prefs));
  },

  /** How often the player has moved first, per kind of game; a value that cannot be read counts as even. */
  async getOpenings(): Promise<{ online: number; ai: number }> {
    const read = (v: unknown): number => (Number.isSafeInteger(v) ? (v as number) : 0);
    try {
      const raw = JSON.parse((await AsyncStorage.getItem(KEYS.openings)) ?? '{}') as Record<string, unknown> | null;
      return { online: read(raw?.online), ai: read(raw?.ai) };
    } catch {
      return { online: 0, ai: 0 };
    }
  },

  async setOpenings(openings: { online: number; ai: number }): Promise<void> {
    await AsyncStorage.setItem(KEYS.openings, JSON.stringify(openings));
  },

  /** The online match this phone was playing, so that reopening the app goes back to it. */
  async getLiveMatchId(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.liveMatch);
  },

  async setLiveMatchId(matchId: string | null): Promise<void> {
    if (matchId === null) await AsyncStorage.removeItem(KEYS.liveMatch);
    else await AsyncStorage.setItem(KEYS.liveMatch, matchId);
  },

  async getMatchHistory(): Promise<LocalMatchRecord[]> {
    return (await readRaw()).flatMap((e) => parseLocalMatch(e) ?? []);
  },

  /** Adds a record; one with the same id is already there, so saving twice stores it once. */
  async appendMatchHistory(record: LocalMatchRecord): Promise<LocalMatchRecord[]> {
    const existing = await readRaw();
    const stored = existing.some((e) => parseLocalMatch(e)?.id === record.id);
    if (!stored) await AsyncStorage.setItem(KEYS.matchHistory, JSON.stringify([record, ...existing].slice(0, MAX_LOCAL_HISTORY)));
    return storageService.getMatchHistory();
  },

  async clearMatchHistory(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.matchHistory);
  },
};
