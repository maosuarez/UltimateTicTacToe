## Context

See `proposal.md` for motivation. The desktop application uses `buildAccentVars(accentColor)` and sets `--red` on `document.documentElement.style`, ensuring buttons, active navigation, marks, inputs, and avatars instantly reflect custom player colors.

In `apps/web`, `useSettingsDomSync` applies `buildAccentVars(colorX)` and sets `--red`, but several views (`play/page.tsx`, `lobby/page.tsx`, `ResultPlayerCard.tsx`, `ranking/page.tsx`, `account/page.tsx`) still hardcode static blue and red hex strings (`#3B82F6`, `#EF4444`, `#1D4ED8`, `#B91C1C`) for avatar backgrounds and glow highlights. Furthermore, `useSettingsDomSync` only sets `--red` without computing `--red-hi` or `--red-dim`, leaving red chips and secondary accents detached from `colorO`.

## Goals / Non-Goals

**Goals:**
- Guarantee complete dynamic propagation of Player X color (`colorX`) to all primary accents in web (`--primary`, `--primary-hi`, `--primary-dim`, `--blue`, `--blue-hi`, `--blue-dim`).
- Extend DOM synchronization to derive complete token sets for Player O (`colorO`): `--red`, `--red-hi`, and `--red-dim`.
- Replace all hardcoded blue/red hex codes in web components and views with semantic CSS custom properties.
- Ensure instantaneous visual updates upon selecting any color in Settings without requiring a page reload or leaving lingering static shades.

**Non-Goals:**
- Permitting arbitrary user input of hex codes via text fields (color choices remain curated by the `COLORS_X` and `COLORS_O` palette).
- Changing backend database schemas for colors (stored in existing local settings and player metadata).

## Decisions

### Decision 1: Symmetrical Accent Token Derivation in `useSettingsDomSync`
- **Choice:** When `colorX` or `colorO` updates, `useSettingsDomSync` writes full color sets to `document.documentElement.style`:
  - Player X / Primary: writes `--primary`, `--primary-hi`, `--primary-dim`, `--blue`, `--blue-hi`, `--blue-dim` from `buildAccentVars(colorX)`.
  - Player O / Secondary: writes `--red`, `--red-hi` (`color-mix(in srgb, ${colorO} 80%, white)`), and `--red-dim` (`color-mix(in srgb, ${colorO} 14%, transparent)`).
- **Rationale:** Standardizes CSS token generation so chips (`.chip.red`), badges, and player O indicators react dynamically just like Player X.

### Decision 2: Semantic Gradients for Player Avatars and Cards
- **Choice:** Update avatar and player card gradients across `play/page.tsx`, `lobby/page.tsx`, and `ResultPlayerCard.tsx` to reference CSS variables:
  - Side X: `linear-gradient(140deg, var(--blue), color-mix(in srgb, var(--blue) 75%, black))`
  - Side O: `linear-gradient(140deg, var(--red), color-mix(in srgb, var(--red) 75%, black))`
- **Rationale:** Eliminates hardcoded blue (`#3B82F6`/`#1D4ED8`) and red (`#EF4444`/`#B91C1C`) so that picking violet (`#8B5CF6`) or green (`#22C55E`) smoothly scales the entire gradient.

### Decision 3: Rehydration Synchronization in `settingsStore`
- **Choice:** Add `onRehydrateStorage` hook in `apps/web/src/stores/settingsStore.ts` that immediately applies the persisted `colorX` and `colorO` values when client-side storage is rehydrated.
- **Rationale:** Prevents flash of default blue on page reload when a user has configured a custom accent color like purple or green.

## Risks / Trade-offs

- **[Risk] CSS `color-mix()` Compatibility**: Older browsers might not support `color-mix(in srgb, ...)`.
  - *Mitigation*: All target modern desktop and mobile evergreen browsers supported by the project (Chrome 111+, Safari 16.2+, Firefox 113+) fully support CSS `color-mix()`. Base `--blue` and `--red` static tokens provide immediate fallback.
