// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import i18n, { setAppLanguage } from '../i18n';

describe('document language', () => {
  it('follows the selected language', async () => {
    await setAppLanguage('es');
    expect(document.documentElement.lang).toBe('es');
    await setAppLanguage('en');
    expect(document.documentElement.lang).toBe('en');
    expect(i18n.language).toBe('en');
  });
});
