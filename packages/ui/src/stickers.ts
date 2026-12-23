/**
 * Chat stickers: faces on the X and O of the game, shared by desktop, web and mobile.
 * Keys are the sticker codes of `@ultimate-tricki/game-core` (quickChat.ts).
 */
export const STICKERS = {
  happy: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 15l34 34M49 15L15 49" stroke="#3B82F6" stroke-width="22" stroke-linecap="round"/>
    <circle cx="25.5" cy="28" r="3.3" fill="#fff"/>
    <circle cx="38.5" cy="28" r="3.3" fill="#fff"/>
    <path d="M25 36q7 8 14 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  laugh: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#3a1518" stroke="#EF4444" stroke-width="8"/>
    <path d="M22 29q3.5-5 7 0M35 29q3.5-5 7 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M24 35h16q-1 10-8 10t-8-10z" stroke="#fff" stroke-width="2.8" fill="#fff" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  wink: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 15l34 34M49 15L15 49" stroke="#3B82F6" stroke-width="22" stroke-linecap="round"/>
    <circle cx="25.5" cy="28" r="3.3" fill="#fff"/>
    <path d="M35 28h7" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M25 36q7 7 14 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  cool: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#3a1518" stroke="#EF4444" stroke-width="8"/>
    <path d="M17 24h30v3q-1 7-7 7t-7-6h-2q-1 6-7 6t-7-7z" fill="#fff"/>
    <path d="M26 40q6 5 12 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  party: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 15l34 34M49 15L15 49" stroke="#3B82F6" stroke-width="22" stroke-linecap="round"/>
    <path d="M22 29q3.5-5 7 0M35 29q3.5-5 7 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M25 35q7 9 14 0z" stroke="#fff" stroke-width="2.8" fill="#fff" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M32 1l8 15H24z" fill="#F59E0B"/>
    <circle cx="8" cy="30" r="2.5" fill="#F59E0B"/>
    <circle cx="56" cy="31" r="2.5" fill="#22C55E"/>
    <circle cx="50" cy="6" r="2.5" fill="#F87171"/>
  </svg>`,
  grateful: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#3a1518" stroke="#EF4444" stroke-width="8"/>
    <path d="M22 29q3.5-5 7 0M35 29q3.5-5 7 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M25 36q7 7 14 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M50 60C36 50 40 41 46 42q3 0 4 4 1-4 4-4c6-1 10 8-4 18z" fill="#F472B6" stroke="#17171a" stroke-width="2"/>
  </svg>`,
  surprised: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#3a1518" stroke="#EF4444" stroke-width="8"/>
    <circle cx="25.5" cy="27" r="4" fill="#fff"/>
    <circle cx="38.5" cy="27" r="4" fill="#fff"/>
    <circle cx="32" cy="41" r="4.5" fill="#fff"/>
  </svg>`,
  unsure: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 15l34 34M49 15L15 49" stroke="#3B82F6" stroke-width="22" stroke-linecap="round"/>
    <circle cx="25.5" cy="25" r="3.3" fill="#fff"/>
    <circle cx="38.5" cy="25" r="3.3" fill="#fff"/>
    <path d="M27 38l10-3" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  nervous: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#3a1518" stroke="#EF4444" stroke-width="8"/>
    <circle cx="25.5" cy="28" r="3.3" fill="#fff"/>
    <circle cx="38.5" cy="28" r="3.3" fill="#fff"/>
    <path d="M23 40q3-4 6 0t6 0 6 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M51 8q7 9 0 12-7-3 0-12z" fill="#60A5FA"/>
  </svg>`,
  sad: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 15l34 34M49 15L15 49" stroke="#3B82F6" stroke-width="22" stroke-linecap="round"/>
    <circle cx="25.5" cy="28" r="3.3" fill="#fff"/>
    <circle cx="38.5" cy="28" r="3.3" fill="#fff"/>
    <path d="M26 40q6-6 12 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  crying: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#3a1518" stroke="#EF4444" stroke-width="8"/>
    <path d="M22 27q3.5 4 7 0M35 27q3.5 4 7 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M26 43q6-6 12 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M23 33v9M41 33v9" stroke="#60A5FA" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  sleepy: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 15l34 34M49 15L15 49" stroke="#3B82F6" stroke-width="22" stroke-linecap="round"/>
    <path d="M22 27q3.5 4 7 0M35 27q3.5 4 7 0" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="32" cy="38" r="3" fill="#fff"/>
    <path d="M50 3h9l-9 10h9" stroke="#FAFAFA" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
} as const;

export type StickerId = keyof typeof STICKERS;
