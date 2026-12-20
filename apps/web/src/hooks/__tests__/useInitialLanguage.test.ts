// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n, { detectLanguage, setAppLanguage } from '@/services/i18n';
import { useSettingsStore } from '@/stores/settingsStore';
import { applyInitialLanguage } from '../useInitialLanguage';

beforeEach(() => {
  localStorage.clear();
  useSettingsStore.setState({ language: 'en', languageChosen: false });
});

afterEach(async () => {
  await setAppLanguage('en');
  localStorage.clear();
});

describe('detectLanguage', () => {
  it.each([
    [['es-MX', 'en'], 'es'],
    [['en-GB'], 'en'],
    [['fr-FR', 'es'], 'es'],
    [['fr', 'de'], null],
    [[], null],
  ] as const)('%j → %s', (preferred, expected) => {
    expect(detectLanguage(preferred)).toBe(expected);
  });
});

describe('applyInitialLanguage', () => {
  it('uses the browser language for a new visitor, without saving it as a choice', () => {
    applyInitialLanguage(['es-ES']);
    expect(i18n.language).toBe('es');
    expect(useSettingsStore.getState()).toMatchObject({ language: 'es', languageChosen: false });
  });

  it('lets a saved choice win over the browser language', () => {
    useSettingsStore.setState({ language: 'en', languageChosen: true });
    applyInitialLanguage(['es-ES']);
    expect(i18n.language).toBe('en');
  });

  it('applies a saved Spanish choice in an English browser', () => {
    useSettingsStore.setState({ language: 'es', languageChosen: true });
    applyInitialLanguage(['en-US']);
    expect(i18n.language).toBe('es');
  });

  it('stays in English for an unsupported language', () => {
    applyInitialLanguage(['fr-FR']);
    expect(i18n.language).toBe('en');
    expect(useSettingsStore.getState().language).toBe('en');
  });

  it('detects again on the next visit while nothing was chosen', async () => {
    applyInitialLanguage(['es']);
    await setAppLanguage('en');
    applyInitialLanguage(['en-US']);
    expect(i18n.language).toBe('en');
  });
});
