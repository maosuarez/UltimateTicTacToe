import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AA_TEXT, contrastRatio, fillTone, textTone } from '@ultimate-tricki/ui';

const css = readFileSync('../../packages/ui/src/tokens.css', 'utf8');
const [darkCss, lightCss] = [css.slice(0, css.indexOf('[data-theme="light"]')), css.slice(css.indexOf('[data-theme="light"]'))];
const token = (block: string, name: string): string => {
  const value = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block)?.[1];
  if (!value) throw new Error(`no --${name}`);
  return value;
};
const SURFACES = ['bg', 'surface', 'surface-2', 'card', 'card-hi'];
const PLAYER_COLORS = ['#3B82F6', '#06B6D4', '#8B5CF6', '#22C55E', '#EF4444', '#F59E0B', '#EC4899', '#71717A'];

describe.each([['dark', darkCss], ['light', lightCss]] as const)('%s theme', (theme, block) => {
  const surfaces = SURFACES.map((s) => token(block, s));

  it.each(['text-2', 'text-3', 'green-text', 'amber-text'])('--%s reads on every surface', (name) => {
    for (const s of surfaces) expect(contrastRatio(token(block, name), s)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(PLAYER_COLORS)('text in player color %s reads on every surface', (color) => {
    for (const s of surfaces) expect(contrastRatio(textTone(color, theme), s)).toBeGreaterThanOrEqual(AA_TEXT);
  });
});

describe('filled buttons', () => {
  it.each(PLAYER_COLORS)('carry white text over player color %s', (color) => {
    expect(contrastRatio(fillTone(color), '#ffffff')).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('uses the same defaults in the stylesheet', () => {
    for (const [name, color] of [['blue', '#3B82F6'], ['red', '#EF4444']]) {
      expect(token(css, `${name}-fill`).toLowerCase()).toBe(fillTone(color));
      expect(token(css, `${name}-text-on-dark`).toLowerCase()).toBe(textTone(color, 'dark'));
      expect(token(css, `${name}-text-on-light`).toLowerCase()).toBe(textTone(color, 'light'));
    }
  });
});
