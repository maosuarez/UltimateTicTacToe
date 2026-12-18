/**
 * WCAG contrast of `#rrggbb` colors, and tones of a color that reach AA
 * (4.5:1) for text. Any other CSS color is returned mixed without a check.
 */
export const AA_TEXT = 4.5;

type Rgb = [number, number, number];

/** Surfaces that make text hardest to read in each theme: its raised card. */
const HARDEST_SURFACE = { dark: '#2A2A2F', light: '#F1F1F3' } as const;
/** Opacity of the tinted backgrounds (`--blue-dim`, `--red-dim`). */
const TINT = 0.14;

function parseHex(color: string): Rgb | null {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  return match ? [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)] : null;
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

function blend(top: Rgb, bottom: Rgb, opacity: number): Rgb {
  return [0, 1, 2].map((i) => top[i] * opacity + bottom[i] * (1 - opacity)) as Rgb;
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Contrast ratio between two `#rrggbb` colors; NaN for anything else. */
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [parseHex(a), parseHex(b)];
  return x && y ? ratio(x, y) : NaN;
}

/** Moves the color towards black or white, as little as possible, until it passes against every background. */
function shift(color: string, towards: 'black' | 'white', backgrounds: (base: Rgb) => Rgb[]): string {
  const base = parseHex(color);
  if (!base) return `color-mix(in srgb, ${color} 55%, ${towards})`;
  const end: Rgb = towards === 'black' ? [0, 0, 0] : [255, 255, 255];
  for (let keep = 100; keep > 0; keep -= 2) {
    const hex = toHex(blend(base, end, keep / 100));
    const tone = parseHex(hex) as Rgb;
    if (backgrounds(base).every((bg) => ratio(tone, bg) >= AA_TEXT)) return hex;
  }
  return toHex(end);
}

/** Background of filled controls, which carry white text. */
export function fillTone(color: string): string {
  return shift(color, 'black', () => [[255, 255, 255]]);
}

/** Tone for text in that color, over any surface of the theme and over its own tint. */
export function textTone(color: string, theme: 'dark' | 'light'): string {
  const surface = parseHex(HARDEST_SURFACE[theme]) as Rgb;
  return shift(color, theme === 'dark' ? 'white' : 'black', (base) => [surface, blend(base, surface, TINT)]);
}
