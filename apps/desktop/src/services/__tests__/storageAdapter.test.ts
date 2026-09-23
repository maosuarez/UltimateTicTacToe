import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LocalStorageAdapter, MemoryStorageAdapter, createPlatformStorage } from '../storage/storageAdapter';

describe('Storage Adapters', () => {
  describe('MemoryStorageAdapter', () => {
    it('sets, gets, and removes values in memory', () => {
      const adapter = new MemoryStorageAdapter();
      expect(adapter.getItem('testKey')).toBeNull();

      adapter.setItem('testKey', 'testValue');
      expect(adapter.getItem('testKey')).toBe('testValue');

      adapter.removeItem('testKey');
      expect(adapter.getItem('testKey')).toBeNull();
    });
  });

  describe('LocalStorageAdapter', () => {
    const memory = new Map<string, string>();
    const fakeLocalStorage = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => { memory.set(k, v); },
      removeItem: (k: string) => { memory.delete(k); },
      clear: () => { memory.clear(); },
    };

    beforeEach(() => {
      memory.clear();
      vi.stubGlobal('localStorage', fakeLocalStorage);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('sets, gets, and removes values via localStorage', () => {
      const adapter = new LocalStorageAdapter();
      expect(adapter.getItem('dummyKey')).toBeNull();

      adapter.setItem('dummyKey', 'dummyValue');
      expect(adapter.getItem('dummyKey')).toBe('dummyValue');

      adapter.removeItem('dummyKey');
      expect(adapter.getItem('dummyKey')).toBeNull();
    });
  });

  describe('createPlatformStorage', () => {
    it('returns a working IStorageAdapter instance in fallback or window environment', () => {
      const storage = createPlatformStorage();
      storage.setItem('platformKey', 'platformValue');
      expect(storage.getItem('platformKey')).toBe('platformValue');
      storage.removeItem('platformKey');
      expect(storage.getItem('platformKey')).toBeNull();
    });
  });
});

