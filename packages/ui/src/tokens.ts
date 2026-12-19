/**
 * Design tokens shared across desktop, web, and mobile.
 * Source of truth for values also emitted as CSS custom properties in `tokens.css`
 * (consumed by desktop/web) — keep both in sync when changing a value.
 */
export const colors = {
  bg: '#0E0E10',
  surface: '#151517',
  surface2: '#1A1A1D',
  card: '#222226',
  cardHi: '#2A2A2F',
  border: '#2A2A2F',
  borderHi: '#3A3A41',
  overlay: 'rgba(8,8,10,.72)',
  // Veil over a sub-board that is not playable; mirrors --locked-overlay in tokens.css.
  lockedOverlay: 'rgba(8,8,10,.25)',
  text: '#FAFAFA',
  text2: '#A1A1AA',
  text3: '#9A9AA3',
  textDim: '#52525B',
  blue: '#3B82F6',
  blueHi: '#60A5FA',
  blueDim: 'rgba(59,130,246,.14)',
  // Behind white text; mirrors --blue-fill / --red-fill in tokens.css.
  blueFill: '#3472D8',
  redFill: '#D73D3D',
  red: '#EF4444',
  redHi: '#F87171',
  redDim: 'rgba(239,68,68,.14)',
  green: '#22C55E',
  amber: '#F59E0B',
  error: '#DC2626',
  violet: '#8B5CF6',
} as const;

export const radii = {
  xs: 4,
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
} as const;

export const typography = {
  fontSans: "'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif",
  fontMono: "'JetBrains Mono', ui-monospace, monospace",
} as const;

export const motion = {
  fast: 100,
  base: 180,
  slow: 280,
  ease: 'cubic-bezier(.22,.61,.36,1)',
} as const;

export { buildAccentVars, buildRedVars } from './accent';
export { AA_TEXT, contrastRatio, fillTone, textTone } from './contrast';
