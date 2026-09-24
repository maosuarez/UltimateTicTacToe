## Why

Currently, the `Avatar` component extracts initials by splitting strings naively on whitespace and taking the first character of each word. For AI opponents with names like `Strategist (Hard)` or `Random (Easy)`, this produces malformed initials such as `"S("` or `"R("`. In addition, users have no built-in way to choose a visual avatar in their profile or settings, and bots lack distinct, recognizable AI identities. Adding a curated avatar catalog with robot illustrations for bots and custom selection for players resolves the visual glitches and significantly elevates app polish.

## What Changes

- **Initials Sanitization & Fallback**:
  - Sanitize the `Avatar` component across web and desktop to strip non-alphanumeric characters (parentheses, brackets, symbols) before generating initials. A name like `Strategist (Hard)` will cleanly display `SH` or a robot avatar instead of `S(`.
- **Dedicated Bot Avatars**:
  - Provide built-in, thematic SVG robot avatars for all AI agent tiers (`easy`/Flattie, `med`/Tactician, `hard`/Strategist, and custom agents). When rendering a bot opponent, `Avatar` automatically displays its corresponding bot icon rather than initials.
- **Curated Avatar Library & Selection**:
  - Integrate a curated, zero-dependency SVG avatar library (featuring bots, retro gamers, cyber creatures, and geometric mascots) into `@ultimate-tricki/ui`.
  - Provide an Avatar Picker in Profile and Settings allowing users to choose from presets or provide an avatar URL.
  - Persist chosen avatar in `UserProfile.avatarUrl` in Supabase and local state.
- **Component Parity**:
  - Upgrade `Avatar` component in both `apps/web` and `apps/desktop` to support image URLs, avatar preset IDs, and bot identifiers with automatic fallbacks.

## Capabilities

### Modified Capabilities
- `ui-design-system`: Add specifications for the player and bot avatar system, curated presets, initials sanitization, and fallback rendering behavior.

## Impact

- **UI Components**: `Avatar.tsx` in `apps/web` and `apps/desktop`, `@ultimate-tricki/ui`.
- **Profiles & Settings**: `apps/web/src/app/profile/page.tsx`, `apps/desktop/src/pages/ProfilePage.tsx`, `apps/web/src/app/settings/page.tsx`.
- **Game Views**: `PlayerCard` in `apps/desktop/src/pages/GamePage.tsx` and `apps/web/src/app/play/page.tsx`, `ResultPlayerCard.tsx`, and `Sidebar.tsx`.
- **Services & Stores**: `userStore.ts`, `settingsStore.ts`, `supabase.service.ts`.
