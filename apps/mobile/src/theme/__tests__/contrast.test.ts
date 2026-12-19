import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { AA_TEXT, colors, contrastRatio } from '@ultimate-tricki/ui';

const hex = (n: number): string => n.toString(16).padStart(2, '0');

/** Flattens `rgba(r,g,b,a)` over an opaque `#rrggbb` into `#rrggbb`. */
function over(rgba: string, base: string): string {
  const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(rgba);
  if (!m) return rgba;
  const a = Number(m[4]);
  const b = [1, 3, 5].map((i) => parseInt(base.slice(i, i + 2), 16));
  const mixed = [m[1], m[2], m[3]].map((c, i) => Math.round(Number(c) * a + b[i] * (1 - a)));
  return `#${mixed.map(hex).join('')}`;
}

type Token = keyof typeof colors;

// Backgrounds each text token sits on in apps/mobile/src. Tinted ones are flattened over
// the surface they overlay (active chip and sub-board over surface2/bg, own-turn card over card).
const SURFACES: Token[] = ['bg', 'surface', 'surface2', 'card', 'cardHi'];
const TINTED = [over(colors.blueDim, colors.surface2), over(colors.blueDim, colors.bg), over(colors.blueDim, colors.card), over(colors.redDim, colors.bg)];
const bg = (t: Token): string => colors[t];

const TEXT_ON: Array<[Token, string[]]> = [
  ['text', [...SURFACES.map(bg), ...TINTED]],
  ['text2', SURFACES.map(bg)],
  ['text3', [...SURFACES.map(bg), ...TINTED]], // labels, captions, placeholders, inactive tabs
  ['blueHi', [...SURFACES.map(bg), ...TINTED]], // active tab, rating, turn text
  ['redHi', [...SURFACES.map(bg), over(colors.redDim, colors.bg), ...TINTED]], // errors, sign out, defeat
  ['green', SURFACES.map(bg)], // victory, ready, wins
  ['amber', SURFACES.map(bg)], // rated badge, streak
];

const WHITE_ON: Token[] = ['blueFill', 'redFill', 'error']; // primary, danger-fill and destructive buttons

describe('mobile text contrast', () => {
  it.each(TEXT_ON.flatMap(([fg, bgs]) => bgs.map((b) => [fg, b] as const)))('%s on %s is at least 4.5:1', (fg, b) => {
    expect(contrastRatio(colors[fg], b)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(WHITE_ON)('white text on %s is at least 4.5:1', (t) => {
    expect(contrastRatio('#FFFFFF', colors[t])).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('uses no dim color for text', () => {
    // textDim is decorative (2.5:1); nothing readable may use it.
    const sources = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const f = join(dir, n);
        if (statSync(f).isDirectory()) return n === '__tests__' ? [] : sources(f);
        return f.endsWith('.tsx') ? [f] : [];
      });
    for (const f of sources(join(__dirname, '../..'))) expect(readFileSync(f, 'utf8')).not.toMatch(/colors\.textDim/);
  });
});

describe('tokens.ts vs tokens.css (dark theme, which mobile uses)', () => {
  const css = readFileSync(join(__dirname, '../../../../../packages/ui/src/tokens.css'), 'utf8');
  const root = css.slice(0, css.indexOf('[data-theme'));
  const kebab = (k: string): string => k.replace(/[A-Z\d]/g, (c) => `-${c.toLowerCase()}`);
  const cssValue = (k: string): string | undefined => new RegExp(`--${kebab(k)}:\\s*([^;]+);`).exec(root)?.[1].trim();

  it.each(Object.entries(colors))('%s matches its CSS variable', (key, value) => {
    expect(cssValue(key)?.toLowerCase()).toBe(value.toLowerCase());
  });
});
