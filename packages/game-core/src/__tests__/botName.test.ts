import { describe, expect, it } from 'vitest';
import { botStoredName, canonicalBotName, localizeBotName, parseBotName } from '../botName';

describe('stored AI opponent names', () => {
  it('new rows use the canonical English form', () => {
    expect(botStoredName('Flattie', 'easy')).toBe('Flattie (Easy)');
    expect(botStoredName('Strategist', 'hard')).toBe('Strategist (Hard)');
  });

  it.each([
    ['Flattie (Fácil)', 'Flattie', 'easy'],
    ['Flattie (Medio)', 'Flattie', 'medium'],
    ['Flattie (Difícil)', 'Flattie', 'hard'],
    ['Flattie (Experto)', 'Flattie', 'expert'],
    ['AI (Experto)', 'AI', 'expert'],
    ['Tactician (Medium)', 'Tactician', 'medium'],
    ['Strategist (hard)', 'Strategist', 'hard'],
    ['Flattie (Easy)', 'Flattie', 'easy'],
  ])('recognises %s', (name, bot, difficulty) => {
    expect(parseBotName(name)).toEqual({ bot, difficulty });
  });

  it.each(['Alex (Hard)', 'Neural Master (Difícil)', 'Alex [PRO]', 'Flattie', 'Flattie (v2)', 'Strategist (Hard) Jr', 'Flattie (Easy) (x)', 'Maria (Medio)', ''])('leaves %s alone', (name) => {
    expect(parseBotName(name)).toBeNull();
    expect(localizeBotName(name, () => 'X')).toBe(name);
  });

  it('rewrites only the difficulty', () => {
    expect(localizeBotName('Strategist (Difícil)', (d) => ({ easy: 'Fácil', medium: 'Medio', hard: 'Difícil', expert: 'Experto' })[d])).toBe('Strategist (Difícil)');
    expect(localizeBotName('Strategist (Hard)', () => 'Difícil')).toBe('Strategist (Difícil)');
  });
});

describe('canonicalBotName', () => {
  it('writes older Spanish rows in the canonical English form and leaves other names alone', () => {
    expect(canonicalBotName('Flattie (Difícil)')).toBe('Flattie (Hard)');
    expect(canonicalBotName('Flattie (Easy)')).toBe('Flattie (Easy)');
    expect(canonicalBotName('Alex (Difícil)')).toBe('Alex (Difícil)');
  });
});
