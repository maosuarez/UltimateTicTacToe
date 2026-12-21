// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import i18n, { setAppLanguage } from '@/services/i18n';
import { useSettingsStore } from '@/stores/settingsStore';

afterEach(async () => {
  localStorage.clear();
  useSettingsStore.setState({ language: 'en' });
  await setAppLanguage('en');
});

describe('the language preference of existing users', () => {
  it('a language saved by an earlier version still loads from the same storage key', async () => {
    localStorage.setItem('tricki-settings', JSON.stringify({ state: { language: 'es', theme: 'dark' }, version: 0 }));
    await useSettingsStore.persist.rehydrate();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(useSettingsStore.getState().language).toBe('es');
    expect(i18n.resolvedLanguage).toBe('es');
    expect(document.documentElement.lang).toBe('es');
  });

  it('choosing a language is saved under that key, and nothing is guessed from the browser', async () => {
    expect(useSettingsStore.getState().language).toBe('en');
    useSettingsStore.getState().setLanguage('es');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(JSON.parse(localStorage.getItem('tricki-settings') ?? '{}').state.language).toBe('es');
    expect(i18n.resolvedLanguage).toBe('es');
  });

  it('with nothing saved the app starts in English whatever the browser language is', async () => {
    Object.defineProperty(window.navigator, 'language', { value: 'es-CO', configurable: true });
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.getState().language).toBe('en');
    expect(i18n.resolvedLanguage).toBe('en');
  });
});
