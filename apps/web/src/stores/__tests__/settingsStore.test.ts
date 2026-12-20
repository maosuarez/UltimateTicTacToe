import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '../settingsStore';
import i18n from '@/services/i18n';

const STORAGE_KEY = 'tricki-web-settings';

beforeEach(() => {
  localStorage.clear();
  useSettingsStore.setState({ language: 'en', languageChosen: false });
});

afterEach(async () => {
  await i18n.changeLanguage('en');
  localStorage.clear();
});

describe('settingsStore — language', () => {
  it('defaults to English', () => {
    expect(useSettingsStore.getState().language).toBe('en');
  });

  it('setLanguage updates the store and switches i18n', async () => {
    useSettingsStore.getState().setLanguage('es');

    expect(useSettingsStore.getState().language).toBe('es');
    await Promise.resolve();
    expect(i18n.language).toBe('es');
  });

  it('persists the language preference under tricki-web-settings', () => {
    useSettingsStore.getState().setLanguage('es');

    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string).state.language).toBe('es');
  });

  it('keeps a language saved before detection existed as the user\'s choice', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { language: 'es' }, version: 0 }));

    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState()).toMatchObject({ language: 'es', languageChosen: true });
  });

  it('does not touch i18n while hydrating: the language is applied after hydration', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { language: 'es', languageChosen: true }, version: 1 }));

    await useSettingsStore.persist.rehydrate();

    expect(i18n.language).toBe('en');
  });

  it('records a pick as a choice but a detected language as not chosen', () => {
    useSettingsStore.getState().setDetectedLanguage('es');
    expect(useSettingsStore.getState()).toMatchObject({ language: 'es', languageChosen: false });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) as string).state.languageChosen).toBe(false);

    useSettingsStore.getState().setLanguage('en');
    expect(useSettingsStore.getState()).toMatchObject({ language: 'en', languageChosen: true });
  });

  it('keeps working when storage refuses writes (private mode)', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    expect(() => useSettingsStore.getState().setLanguage('es')).not.toThrow();
    expect(useSettingsStore.getState().language).toBe('es');
    setItem.mockRestore();
  });
});
