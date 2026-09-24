## Context

See `proposal.md` for background. The existing `Avatar` component (`apps/web/src/components/ui/Avatar.tsx` and `apps/desktop/src/components/ui/Avatar.tsx`) computes initials naively:
`name.trim().split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 2)`.
When the opponent is an AI agent such as `Strategist (Hard)`, splitting on whitespace yields `["Strategist", "(Hard)"]`, taking `'S'` and `'('` as initials (`"S("`).

Moreover, users have no built-in avatar picker in their profile, and bots have no distinctive robot visual identities.

## Goals / Non-Goals

**Goals:**
- Eliminate ugly punctuation artifacts like `S(` by sanitizing name input before extracting initials.
- Provide a curated library of built-in vector/SVG avatars (including dedicated robot avatars for each AI difficulty tier) that load instantly and work 100% offline.
- Enable users to pick an avatar preset in Profile/Settings or enter a custom avatar image URL, persisted in Supabase (`avatar_url`) and local state.
- Automatically assign thematic robot avatars to AI opponents in Game, Lobby, and Result screens.
- Gracefully handle broken image URLs by falling back to sanitized initials on the player's accent gradient.

**Non-Goals:**
- Building a complex multi-layered avatar generator engine from scratch (we use curated vector presets and support external generator URLs like DiceBear).
- Server-side image resizing/cropping backend service (client-side SVG and modern CSS `object-fit: cover` handle scaling).

## Decisions

### Decision 1: Curated SVG Avatar Library with DiceBear URL Compatibility
- **Choice:** Bundle a curated set of lightweight SVG avatars into `@ultimate-tricki/ui` (under `@ultimate-tricki/ui/avatars`):
  - **4 Bot Avatars**: Flattie (`bot-easy`), Tactician (`bot-med`), Strategist (`bot-hard`), and Neural Master (`bot-custom`).
  - **12 Player Presets**: Curated cyberpunk, retro gamer, and mascot vector avatars.
  - **Custom URL Support**: Support any external image URL (e.g. DiceBear `https://api.dicebear.com/9.x/bottts/svg?seed=...` or uploaded profile picture).
- **Rationale:** Built-in SVG presets ensure zero external network calls, zero CDN latency, zero downtime, and complete offline reliability in Tauri desktop. Custom URL support allows infinite user personalization.
- **Alternatives considered:**
  - *External CDN only (e.g. gravatar or pure dicebear API)*: Breaks completely in offline desktop play or under strict network firewalls.
  - *Full NPM bundle of `@dicebear/core` with multiple styles*: Adds significant bundle bloat (~500KB+) for simple avatar rendering.

### Decision 2: Sanitized Initials Extraction Algorithm
- **Choice:** Refactor initials derivation in `Avatar`:
  ```ts
  function getCleanInitials(name?: string): string {
    if (!name) return '?';
    // Strip non-alphanumeric characters (parentheses, brackets, symbols)
    const cleaned = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
    if (!cleaned) return '?';
    const words = cleaned.split(/\s+/);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return cleaned.slice(0, 2).toUpperCase();
  }
  ```
- **Rationale:** `Strategist (Hard)` becomes `SH` (or renders the bot SVG), `Tactician (Medium)` becomes `TM`, and names with brackets or emojis never leak symbols into the initials badge.

### Decision 3: Automatic Bot Detection & Visual Mapping
- **Choice:** `Avatar` accepts `botTier?: 'easy' | 'med' | 'hard' | 'custom' | boolean` or inspects `name` for bot keywords. When a bot is detected and no explicit avatar image is specified, it automatically renders the corresponding robot SVG with the side's accent background.
- **Rationale:** Immediately resolves the visual glitch across all existing views (Game, Lobby, Replays, Spectator) without requiring extensive rewrites of every call site.

### Decision 4: Interactive Avatar Selector in Profile
- **Choice:** In Profile views (`apps/desktop/src/pages/ProfilePage.tsx` and `apps/web/src/app/profile/page.tsx`), clicking the user's avatar opens an `AvatarPickerModal` displaying the preset grid with active selection checkmarks and an optional custom URL input.
- **Rationale:** Provides an intuitive, immediate customization experience that updates `userStore.profile.avatarUrl` and synchronizes with Supabase.

## Risks / Trade-offs

- **[Risk] External Avatar Image Failures / Slow Networks**: If a user specifies a slow or dead image URL, the UI could hang or show a broken image box.
  - *Mitigation*: The `Avatar` component implements an `onError` handler on the `<img>` tag, instantly falling back to the sanitized initials badge if the image fails to load.
