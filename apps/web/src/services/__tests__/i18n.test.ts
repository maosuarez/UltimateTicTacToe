import { afterEach, describe, expect, it } from 'vitest';
import i18n, { setAppLanguage } from '../i18n';

afterEach(async () => {
  await setAppLanguage('en');
});

describe('i18n service', () => {
  it('initializes with English as the default and fallback language', () => {
    expect(i18n.isInitialized).toBe(true);
    expect(i18n.language).toBe('en');
    expect(i18n.options.fallbackLng).toEqual(['en']);
  });

  it('resolves a known key in the default language', () => {
    expect(i18n.t('nav.home')).toBe('Home');
  });

  it('setAppLanguage switches the active language and translated output', async () => {
    await setAppLanguage('es');
    expect(i18n.language).toBe('es');
    expect(i18n.t('nav.home')).toBe('Inicio');
  });

  it('falls back to English for the other supported language too', async () => {
    await setAppLanguage('es');
    expect(i18n.t('nav.achievements')).toBe('Logros');
    await setAppLanguage('en');
    expect(i18n.t('nav.achievements')).toBe('Achievements');
  });
});
