import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useSettingsStore } from '../settingsStore';
import i18n from '@/services/i18n';

const STORAGE_KEY = 'tricki-web-settings';

beforeEach(() => {
  localStorage.clear();
  useSettingsStore.setState({ language: 'en' });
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

  it('syncs i18n with the persisted language on rehydration', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { language: 'es' }, version: 0 }),
    );

    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState().language).toBe('es');
    expect(i18n.language).toBe('es');
  });
});
