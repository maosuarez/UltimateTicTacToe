import { afterEach, describe, expect, it } from 'vitest';
import i18n, { setAppLanguage } from '@/services/i18n';
import { displayPlayerName } from '../playerName';

afterEach(() => setAppLanguage('en'));

const show = async (lang: 'en' | 'es', name: string): Promise<string> => {
  await setAppLanguage(lang);
  return displayPlayerName(name, i18n.t);
};

describe('built-in AI names stored by this and older builds', () => {
  it.each([
    // [stored, English, Spanish]
    ['Flattie (Easy)', 'Flattie (Easy)', 'Flattie (Fácil)'],
    ['Tactician (Medium)', 'Tactician (Medium)', 'Tactician (Medio)'],
    ['Strategist (Hard)', 'Strategist (Hard)', 'Strategist (Difícil)'],
    ['AI (Expert)', 'AI (Expert)', 'AI (Experto)'],
    // Older desktop builds wrote the Spanish words whatever the language was.
    ['Flattie (Fácil)', 'Flattie (Easy)', 'Flattie (Fácil)'],
    ['Flattie (Medio)', 'Flattie (Medium)', 'Flattie (Medio)'],
    ['Flattie (Difícil)', 'Flattie (Hard)', 'Flattie (Difícil)'],
    ['Flattie (Experto)', 'Flattie (Expert)', 'Flattie (Experto)'],
    ['Tactician (Difícil)', 'Tactician (Hard)', 'Tactician (Difícil)'],
    ['AI (Fácil)', 'AI (Easy)', 'AI (Fácil)'],
  ])('%s', async (stored, en, es) => {
    expect(await show('en', stored)).toBe(en);
    expect(await show('es', stored)).toBe(es);
  });
});

describe('names that must not change', () => {
  it.each([
    'Neural Master (Difícil)', 'Neural Master (Hard)', 'Alex [PRO]', 'Maria (Medio)', 'My Bot (Easy)', 'Flattie', 'Flattie (v2)',
    'Strategist (Hard) Jr', 'ana', 'Opponent',
  ])('%s is shown as stored in both languages', async (name) => {
    expect(await show('en', name)).toBe(name);
    expect(await show('es', name)).toBe(name);
  });
});

describe('names the app stores for a side nobody named', () => {
  it.each([
    ['Player 1', 'Player 1', 'Jugador 1'],
    ['Player 2', 'Player 2', 'Jugador 2'],
    ['Player X', 'Player X', 'Jugador X'],
    ['Player O', 'Player O', 'Jugador O'],
  ])('%s', async (stored, en, es) => {
    expect(await show('en', stored)).toBe(en);
    expect(await show('es', stored)).toBe(es);
  });
});
