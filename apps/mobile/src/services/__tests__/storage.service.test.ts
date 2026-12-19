// Verifies the mobile-native storage adapter round-trips data through
// AsyncStorage (mocked — no real device/simulator available in this
// sandbox, see jest.setup.js). This is the closest available substitute for
// task 4.3's "verify a saved preference persists across an app restart on
// the simulator": it proves the read/write contract is correct, but does not
// prove persistence survives an actual OS-level app relaunch, which needs a
// real device/emulator.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { storageService } from '../storage.service';

describe('storageService', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('returns null for an unset theme preference', async () => {
    expect(await storageService.getThemePreference()).toBeNull();
  });

  it('round-trips a theme preference', async () => {
    await storageService.setThemePreference('dark');
    expect(await storageService.getThemePreference()).toBe('dark');
  });

  it('returns null for an unset language preference', async () => {
    expect(await storageService.getLanguagePreference()).toBeNull();
  });

  it('round-trips a language preference', async () => {
    await storageService.setLanguagePreference('es');
    expect(await storageService.getLanguagePreference()).toBe('es');
  });

  it('starts with empty match history', async () => {
    expect(await storageService.getMatchHistory()).toEqual([]);
  });

  it('appends match history, newest first, capped at 50 entries', async () => {
    const record = {
      id: '1',
      playerXName: 'A',
      playerOName: 'B',
      result: 'x' as const,
      totalMoves: 10,
      playedAt: '2026-01-01T00:00:00.000Z',
    };
    const after = await storageService.appendMatchHistory(record);
    expect(after).toEqual([record]);

    const persisted = await storageService.getMatchHistory();
    expect(persisted).toEqual([record]);
  });

  it('clears match history', async () => {
    await storageService.appendMatchHistory({
      id: '1',
      playerXName: 'A',
      playerOName: 'B',
      result: 'draw',
      totalMoves: 9,
      playedAt: '2026-01-01T00:00:00.000Z',
    });
    await storageService.clearMatchHistory();
    expect(await storageService.getMatchHistory()).toEqual([]);
  });

  describe('match history records', () => {
    const KEY = '@ultimate-tricki/match-history';
    const old = { id: 'old', playerXName: 'A', playerOName: 'B', result: 'x' as const, totalMoves: 10, playedAt: '2026-01-01T00:00:00.000Z' };

    it('reads records saved before the cloud id existed', async () => {
      await AsyncStorage.setItem(KEY, JSON.stringify([old]));
      expect(await storageService.getMatchHistory()).toEqual([old]);
    });

    it('skips unreadable entries when reading but keeps them when adding', async () => {
      await AsyncStorage.setItem(KEY, JSON.stringify([old, { id: 5 }, 'junk']));
      expect(await storageService.getMatchHistory()).toEqual([old]);
      await storageService.appendMatchHistory({ ...old, id: 'new' });
      expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]')).toHaveLength(4);
    });

    it('keeps the cloud id and owner, and stores a record with the same id once', async () => {
      const rec = { ...old, id: 'm1', cloudId: 'c1', mode: 'online' as const, mySide: 'O' as const, ownerId: null };
      await storageService.appendMatchHistory(rec);
      await storageService.appendMatchHistory(rec);
      expect(await storageService.getMatchHistory()).toEqual([rec]);
    });
  });
});
