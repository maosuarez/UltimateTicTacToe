// The medal of each achievement: a ribbon, a scalloped rim and a white figure on metal.
export type Metal = 'gold' | 'bronze' | 'locked';

interface Tones { face: string; ribbon: string; rim: string; figure: string }

export const METALS: Record<Metal, Tones> = {
  gold: { face: '#B07D1A', ribbon: '#6B4A0C', rim: '#F0CB6B', figure: '#FFFFFF' },
  bronze: { face: '#A35F35', ribbon: '#5C3419', rim: '#E2A97E', figure: '#FFFFFF' },
  locked: { face: '#3A3A41', ribbon: '#2A2A2F', rim: '#5A5A63', figure: '#8E8E98' },
};

const line = (d: string, f: string, width = 3): string => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d: string, f: string): string => `<path d="${d}" fill="${f}"/>`;
const dot = (x: number, y: number, r: number, f: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const ring = (r: number, f: string): string => `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${f}" stroke-width="3"/>`;

type Figure = (figure: string, face: string) => string;

const PADLOCK: Figure = (f) => `<rect x="22" y="30" width="20" height="15" rx="3" fill="${f}"/>${line('M26 30v-5a6 6 0 0 1 12 0v5', f, 3.5)}`;

const FIGURES: Record<string, { metal: 'gold' | 'bronze'; draw: Figure }> = {
  first_blood: { metal: 'bronze', draw: (f) => shape('M24 19h16v9a8 8 0 0 1-16 0zM30 35h4v6h-4zM25 41h14v4H25z', f) + line('M24 22h-5v2a5 5 0 0 0 5 5M40 22h5v2a5 5 0 0 1-5 5', f, 2.6) },
  speedster: { metal: 'bronze', draw: (f) => shape('M35 16L21 36h9l-2 14 15-21h-9z', f) },
  good_loser: { metal: 'bronze', draw: (f) => shape('M32 46L20 34a7.6 7.6 0 0 1 12-9.3 7.6 7.6 0 0 1 12 9.3z', f) },
  on_fire: { metal: 'bronze', draw: (f, c) => shape('M32 14c2 8 12 11 12 23a12 12 0 0 1-24 0c0-6 3-8 4-13 3 2 4 4 4 7 3-4 5-9 4-17z', f) + shape('M32 48a6 6 0 0 1-6-6c0-4 4-5 6-10 2 5 6 6 6 10a6 6 0 0 1-6 6z', c) },
  centurion: { metal: 'gold', draw: (f) => line('M17 27l4-3v17', f, 3.4) + `<ellipse cx="31" cy="32.5" rx="4" ry="8" fill="none" stroke="${f}" stroke-width="3.4"/><ellipse cx="43.5" cy="32.5" rx="4" ry="8" fill="none" stroke="${f}" stroke-width="3.4"/>` },
  early_bird: { metal: 'bronze', draw: (f) => shape('M23 38a9 9 0 0 1 18 0z', f) + line('M18 43h28M32 18v5M20 24l3.5 3.5M44 24l-3.5 3.5', f) },
  showtime: { metal: 'bronze', draw: (f) => shape('M32 17l4.6 9.4 10.4 1.5-7.5 7.3 1.8 10.3L32 40.6l-9.3 4.9 1.8-10.3-7.5-7.3 10.4-1.5z', f) },
  defender: { metal: 'bronze', draw: (f, c) => shape('M32 17l12.5 4.5V31c0 8-6 13.5-12.5 16-6.5-2.5-12.5-8-12.5-16v-9.5z', f) + line('M26.5 31.5l4 4 7-7.5', c, 3.4) },
  undefeated: { metal: 'gold', draw: (f) => shape('M18 40V22l8 7 6-12 6 12 8-7v18z', f) + `<rect x="18" y="42" width="28" height="4" rx="1" fill="${f}"/>` },
  grandmaster: { metal: 'gold', draw: (f) => shape('M30.5 15h3v3h3v3h-3v4h-3v-4h-3v-3h3zM22 29c5-5 15-5 20 0l-4 12H26zM23 43h18v4H23z', f) },
  traveler: { metal: 'gold', draw: (f) => ring(13, f) + line('M19 32h26M32 19c-7 8-7 18 0 26M32 19c7 8 7 18 0 26', f, 2.6) },
  diamond: { metal: 'gold', draw: (f, c) => shape('M24 19h16l7 9-15 18-15-18z', f) + line('M18 28h28M27 28l5 16 5-16', c, 2) },
  terminator: { metal: 'gold', draw: (f, c) => `<rect x="20" y="25" width="24" height="19" rx="5" fill="${f}"/>` + line('M32 25v-5', f) + dot(32, 18, 2.6, f) + dot(27, 33, 2.8, c) + dot(37, 33, 2.8, c) + line('M28 39.5h8', c, 2.2) },
  precision: { metal: 'gold', draw: (f) => ring(13, f) + ring(6.5, f) + dot(32, 32, 2.4, f) },
};

const RIM = Array.from({ length: 32 }, (_, i) => {
  const radius = i % 2 ? 27 : 31.5;
  const angle = (i * Math.PI) / 16;
  return `${i ? 'L' : 'M'}${(32 + radius * Math.cos(angle)).toFixed(1)} ${(32 + radius * Math.sin(angle)).toFixed(1)}`;
}).join('');

/** The metal an achievement is made of once it is earned. */
export function medalMetal(id: string, unlocked: boolean): Metal {
  return unlocked ? FIGURES[id]?.metal ?? 'bronze' : 'locked';
}

/** `secret` shows a padlock in place of the figure. */
export function medalSvg(id: string, unlocked: boolean, secret: boolean): string {
  const { face, ribbon, rim, figure } = METALS[medalMetal(id, unlocked)];
  const draw = secret ? PADLOCK : FIGURES[id]?.draw ?? FIGURES.showtime.draw;
  return `<svg viewBox="0 0 64 78"><path d="M18 46l-7 28 10-4 6 8 6-26zM46 46l7 28-10-4-6 8-6-26z" fill="${ribbon}"/><path d="${RIM}z" fill="${rim}" stroke="${rim}" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="32" r="24" fill="${face}"/><path d="M32 8a24 24 0 0 1 17 41L15 15A24 24 0 0 1 32 8z" fill="#fff" opacity="0.12"/>${draw(figure, face)}</svg>`;
}

/** The achievements that have a medal of their own. */
export const MEDAL_IDS = Object.keys(FIGURES);
