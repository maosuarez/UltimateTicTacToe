import { describe, expect, it } from 'vitest';
import i18n, { setAppLanguage } from '@/services/i18n';
import { displayPlayerName } from '../playerName';

describe('stored AI opponents', () => {
  it.each([
    ['Flattie (Easy)', 'Flattie (Fácil)'],
    ['Flattie (Fácil)', 'Flattie (Fácil)'],
    ['Strategist (Difícil)', 'Strategist (Difícil)'],
    ['Strategist (Hard)', 'Strategist (Difícil)'],
    ['Tactician (Medio)', 'Tactician (Medio)'],
    ['AI (Experto)', 'AI (Experto)'],
  ])('shows %s as %s in Spanish', async (stored, shown) => {
    await setAppLanguage('es');
    expect(displayPlayerName(stored, i18n.t)).toBe(shown);
    await setAppLanguage('en');
  });

  it.each([
    ['Flattie (Fácil)', 'Flattie (Easy)'],
    ['Tactician (Medio)', 'Tactician (Medium)'],
    ['Strategist (Difícil)', 'Strategist (Hard)'],
    ['AI (Experto)', 'AI (Expert)'],
    ['Flattie (Easy)', 'Flattie (Easy)'],
  ])('shows %s as %s in English', async (stored, shown) => {
    await setAppLanguage('en');
    expect(displayPlayerName(stored, i18n.t)).toBe(shown);
  });

  it('leaves custom agents and players with parentheses alone', async () => {
    await setAppLanguage('es');
    for (const name of ['Alex (Hard)', 'Neural Master (Difícil)', 'Alex [PRO]', 'Maria (Medio)', 'Ana']) {
      expect(displayPlayerName(name, i18n.t)).toBe(name);
    }
    await setAppLanguage('en');
  });
});
