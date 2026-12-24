// avatars.ts — Curated, zero-dependency SVG avatar catalog shared by the
// `Avatar` components of desktop, web and mobile.
//
// Two families:
//  - Bot avatars: small icon glyphs (viewBox 0 0 24 24, `stroke="currentColor"`,
//    no fill) meant to sit centered on top of the caller's accent gradient —
//    same visual language as `Icon.tsx` in each app.
//  - Player avatars: full-bleed illustrations (viewBox 0 0 64 64) that carry
//    their own background fill and replace the accent gradient entirely. The
//    ones players can pick are in `avatar-figures.ts`.
//
// Both are addressed through the `preset:<id>` scheme understood by `Avatar`
// (see `presetAvatarUrl`/`parsePresetAvatarId`).

import { FIGURES } from './avatar-figures';

/** AI opponent difficulty tiers, each mapped to a dedicated bot illustration. */
export type BotTier = 'easy' | 'med' | 'hard' | 'custom';

export type BotAvatarId = 'bot-easy' | 'bot-med' | 'bot-hard' | 'bot-custom';

export type PlayerAvatarId = keyof typeof FIGURES;

/** The avatars a player can pick, in the order the pickers show them. */
export const PLAYER_AVATAR_IDS = Object.keys(FIGURES) as PlayerAvatarId[]; // Object.keys() widens to string

/** No longer offered, still drawn for accounts that chose one. */
type RetiredAvatarId =
  | 'cyber-1' | 'cyber-2' | 'cyber-3' | 'cyber-4'
  | 'retro-1' | 'retro-2' | 'retro-3' | 'retro-4'
  | 'mascot-1' | 'mascot-2' | 'mascot-3' | 'mascot-4';

export type AvatarPresetId = BotAvatarId | PlayerAvatarId | RetiredAvatarId;

/** Maps a bot difficulty tier to its avatar preset id. */
export const BOT_AVATAR_IDS: Record<BotTier, BotAvatarId> = {
  easy: 'bot-easy',
  med: 'bot-med',
  hard: 'bot-hard',
  custom: 'bot-custom',
};

/**
 * Lowercased substrings of known bot display names, used by `Avatar` to
 * auto-detect a bot when no explicit `botTier` prop is given (e.g. a name
 * like `Strategist (Hard)` read back from match history).
 */
export const BOT_NAME_KEYWORDS: Record<string, BotTier> = {
  flattie: 'easy',
  tactician: 'med',
  strategist: 'hard',
  'neural master': 'custom',
};

export const BOT_AVATARS: Record<BotAvatarId, string> = {
  // Flattie (easy) — round, friendly face, single antenna.
  'bot-easy': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2v3"/>
    <circle cx="12" cy="4.5" r="1"/>
    <rect x="4" y="6" width="16" height="13" rx="5"/>
    <circle cx="9" cy="12" r="1.4" fill="currentColor"/>
    <circle cx="15" cy="12" r="1.4" fill="currentColor"/>
    <path d="M9 16c1 .8 5 .8 6 0"/>
  </svg>`,
  // Tactician (medium) — rectangular visor, radar-dish antenna.
  'bot-med': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2v3"/>
    <circle cx="12" cy="2" r="1.4"/>
    <rect x="3.5" y="6" width="17" height="12" rx="3"/>
    <rect x="6.5" y="10" width="4.5" height="3.5" rx="1"/>
    <rect x="13" y="10" width="4.5" height="3.5" rx="1"/>
    <path d="M8 18v2M16 18v2"/>
  </svg>`,
  // Strategist (hard) — angular visor, sharp "V" antenna.
  'bot-hard': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
    <path d="M9 2l3 3 3-3"/>
    <path d="M4 7l8-2.5L20 7v10l-8 3-8-3z"/>
    <path d="M7.5 11l3 1.5-3 1.5M16.5 11l-3 1.5 3 1.5"/>
  </svg>`,
  // Neural Master (custom agents) — a small neural-network glyph.
  'bot-custom': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
    <circle cx="5" cy="6" r="2"/>
    <circle cx="5" cy="18" r="2"/>
    <circle cx="12" cy="12" r="2.2"/>
    <circle cx="19" cy="7" r="2"/>
    <circle cx="19" cy="17" r="2"/>
    <path d="M6.7 7.2L10 11M6.7 16.8L10 13M14 11l3.3-3M14 13l3.3 3.2"/>
  </svg>`,
};

function playerAvatar(bg: string, art: string): string {
  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" fill="${bg}"/>
    ${art}
  </svg>`;
}

const RETIRED_AVATARS: Record<RetiredAvatarId, string> = {
  // Cyberpunk / cyber creatures — neon visor faces on dark backgrounds.
  'cyber-1': playerAvatar('#1B1035', `
    <path d="M16 40c0-11 7-18 16-18s16 7 16 18v6H16z" fill="#5B21B6"/>
    <rect x="18" y="30" width="28" height="9" rx="4" fill="#22D3EE"/>
    <rect x="22" y="33" width="8" height="3" rx="1.5" fill="#0E7490"/>
    <rect x="34" y="33" width="8" height="3" rx="1.5" fill="#0E7490"/>
    <path d="M32 12v8" stroke="#22D3EE" stroke-width="2" stroke-linecap="round"/>
  `),
  'cyber-2': playerAvatar('#0B1F3A', `
    <path d="M32 12c11 0 17 9 17 20 0 9-8 15-17 15s-17-6-17-15c0-11 6-20 17-20z" fill="#1E3A8A"/>
    <circle cx="24" cy="33" r="4.5" fill="#F472B6"/>
    <circle cx="40" cy="33" r="4.5" fill="#F472B6"/>
    <path d="M24 44c5 3 11 3 16 0" stroke="#F472B6" stroke-width="2" stroke-linecap="round" fill="none"/>
  `),
  'cyber-3': playerAvatar('#0F2027', `
    <rect x="14" y="18" width="36" height="30" rx="10" fill="#134E4A"/>
    <rect x="19" y="28" width="26" height="6" fill="#34D399" opacity="0.9"/>
    <rect x="19" y="37" width="26" height="3" fill="#34D399" opacity="0.5"/>
    <circle cx="26" cy="31" r="1.6" fill="#0F2027"/>
    <circle cx="38" cy="31" r="1.6" fill="#0F2027"/>
  `),
  'cyber-4': playerAvatar('#2A0F2A', `
    <path d="M32 14l14 8v14l-14 8-14-8V22z" fill="#7C2D92"/>
    <path d="M22 20l10-5 10 5" stroke="#FB923C" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="26" cy="32" r="3" fill="#FDBA74"/>
    <circle cx="38" cy="32" r="3" fill="#FDBA74"/>
  `),

  // Retro gamer — chunky 8-bit-style pixel faces on solid backgrounds.
  'retro-1': playerAvatar('#142D1A', `
    <g fill="#84CC16">
      <rect x="18" y="18" width="28" height="28"/>
      <rect x="14" y="22" width="4" height="8"/>
      <rect x="46" y="22" width="4" height="8"/>
    </g>
    <rect x="24" y="27" width="6" height="6" fill="#142D1A"/>
    <rect x="34" y="27" width="6" height="6" fill="#142D1A"/>
    <rect x="24" y="38" width="16" height="4" fill="#142D1A"/>
  `),
  'retro-2': playerAvatar('#2B1710', `
    <g fill="#F59E0B">
      <rect x="16" y="16" width="32" height="32" rx="2"/>
    </g>
    <rect x="23" y="26" width="6" height="6" fill="#2B1710"/>
    <rect x="35" y="26" width="6" height="6" fill="#2B1710"/>
    <rect x="22" y="38" width="20" height="4" fill="#2B1710"/>
    <rect x="26" y="12" width="4" height="4" fill="#F59E0B"/>
    <rect x="34" y="12" width="4" height="4" fill="#F59E0B"/>
  `),
  'retro-3': playerAvatar('#1A1330', `
    <rect x="17" y="17" width="30" height="30" fill="#EC4899"/>
    <rect x="24" y="27" width="5" height="5" fill="#1A1330"/>
    <rect x="35" y="27" width="5" height="5" fill="#1A1330"/>
    <rect x="24" y="37" width="16" height="3" fill="#1A1330"/>
    <rect x="17" y="17" width="30" height="4" fill="#F9A8D4"/>
  `),
  'retro-4': playerAvatar('#101C2E', `
    <rect x="16" y="20" width="32" height="26" fill="#22D3EE"/>
    <rect x="23" y="29" width="5" height="5" fill="#101C2E"/>
    <rect x="36" y="29" width="5" height="5" fill="#101C2E"/>
    <rect x="24" y="39" width="16" height="3" fill="#101C2E"/>
    <rect x="20" y="14" width="6" height="6" fill="#22D3EE"/>
    <rect x="38" y="14" width="6" height="6" fill="#22D3EE"/>
  `),

  // Geometric mascots — simple abstract animal silhouettes.
  'mascot-1': playerAvatar('#1E2A38', `
    <path d="M20 26l-6-12 12 6z" fill="#FB923C"/>
    <path d="M44 26l6-12-12 6z" fill="#FB923C"/>
    <ellipse cx="32" cy="34" rx="16" ry="14" fill="#FDBA74"/>
    <ellipse cx="32" cy="38" rx="7" ry="6" fill="#FFF7ED"/>
    <circle cx="26" cy="31" r="2" fill="#1E2A38"/>
    <circle cx="38" cy="31" r="2" fill="#1E2A38"/>
  `),
  'mascot-2': playerAvatar('#2E2A1F', `
    <circle cx="32" cy="34" r="17" fill="#F5F5F4"/>
    <circle cx="19" cy="20" r="6" fill="#1C1917"/>
    <circle cx="45" cy="20" r="6" fill="#1C1917"/>
    <ellipse cx="25" cy="32" rx="4" ry="5" fill="#1C1917"/>
    <ellipse cx="39" cy="32" rx="4" ry="5" fill="#1C1917"/>
    <ellipse cx="32" cy="41" rx="4" ry="3" fill="#1C1917"/>
  `),
  'mascot-3': playerAvatar('#1F2E2A', `
    <path d="M32 12l16 9v18l-16 9-16-9V21z" fill="#FACC15"/>
    <circle cx="24" cy="30" r="6" fill="#1F2E2A"/>
    <circle cx="40" cy="30" r="6" fill="#1F2E2A"/>
    <circle cx="24" cy="30" r="2.4" fill="#FACC15"/>
    <circle cx="40" cy="30" r="2.4" fill="#FACC15"/>
    <path d="M29 40h6l-3 5z" fill="#1F2E2A"/>
  `),
  'mascot-4': playerAvatar('#2A1F2E', `
    <path d="M32 10l18 22-18 22-18-22z" fill="#C084FC"/>
    <ellipse cx="26" cy="32" rx="3" ry="4" fill="#2A1F2E"/>
    <ellipse cx="38" cy="32" rx="3" ry="4" fill="#2A1F2E"/>
    <path d="M20 24l6 4M44 24l-6 4" stroke="#2A1F2E" stroke-width="2" stroke-linecap="round"/>
    <path d="M27 40q5 4 10 0" stroke="#2A1F2E" stroke-width="2" fill="none" stroke-linecap="round"/>
  `),
};

/** Every preset SVG, keyed by id, for a single lookup regardless of family. */
export const AVATAR_PRESETS: Record<AvatarPresetId, string> = {
  ...BOT_AVATARS,
  ...FIGURES,
  ...RETIRED_AVATARS,
};

const PRESET_URL_PREFIX = 'preset:';

/** Builds the `avatarUrl` value the `Avatar` component resolves back to a preset SVG. */
export function presetAvatarUrl(id: AvatarPresetId): string {
  return `${PRESET_URL_PREFIX}${id}`;
}

/** Extracts the preset id from a `preset:<id>` avatarUrl, or `null` if it isn't one. */
export function parsePresetAvatarId(avatarUrl?: string | null): AvatarPresetId | null {
  if (!avatarUrl || !avatarUrl.startsWith(PRESET_URL_PREFIX)) return null;
  const id = avatarUrl.slice(PRESET_URL_PREFIX.length);
  return Object.prototype.hasOwnProperty.call(AVATAR_PRESETS, id) ? (id as AvatarPresetId) : null;
}

// Photos come only from the sign-in providers. Any other address could show
// anything to the rival, and would tell its owner who is looking.
const PROVIDER_PHOTO = /^https:\/\/(lh\d+\.googleusercontent|avatars\.githubusercontent)\.com\//i;

/** True for the photo an account got from Google or GitHub. */
export function isProviderPhoto(avatarUrl: string): boolean {
  return PROVIDER_PHOTO.test(avatarUrl);
}

/** The figure of an account that never chose one: spread evenly, and the same on every device. */
export function defaultAvatarId(userId: string): PlayerAvatarId {
  let hash = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < userId.length; i++) hash = Math.imul(hash ^ userId.charCodeAt(i), 0x01000193) >>> 0;
  return PLAYER_AVATAR_IDS[hash % PLAYER_AVATAR_IDS.length];
}

/** What to draw for an account: its choice or its photo, else its own figure. Null without an account. */
export function accountAvatarUrl(avatarUrl: string | null | undefined, userId: string | null | undefined): string | null {
  if (avatarUrl && (parsePresetAvatarId(avatarUrl) !== null || isProviderPhoto(avatarUrl))) return avatarUrl;
  return userId ? presetAvatarUrl(defaultAvatarId(userId)) : null;
}
