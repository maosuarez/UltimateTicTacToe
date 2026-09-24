## Why

In the desktop application, selecting a custom player color in Settings (Player X as primary accent and Player O as secondary accent) immediately propagates across the entire application without reload—updating primary buttons, active navigation indicators, input focus rings, game marks, badges, and avatar gradients. In the web application (`apps/web`), although `useSettingsDomSync` applies `buildAccentVars` to the document root, several visual components still hardcode blue and red hex codes (`#3B82F6`, `#EF4444`, `#1D4ED8`, `#B91C1C`) in avatar gradients, match cards, ranking highlights, and lobby elements. Furthermore, Player O color customization does not derive `--red-hi` or `--red-dim` tokens. This causes visual inconsistency when users customize their primary accent color on web.

## What Changes

- **Complete Token Suite Derivation in Web DOM Sync**:
  - Enhance `useSettingsDomSync` to derive `--red-hi` and `--red-dim` dynamically from `colorO` using CSS `color-mix()`, ensuring full parity with Player X token generation.
- **Elimination of Hardcoded Accent Colors Across Web Views**:
  - Refactor Player avatar gradients in `apps/web/src/app/play/page.tsx`, `apps/web/src/app/lobby/page.tsx`, and `apps/web/src/components/game/ResultPlayerCard.tsx` to use `var(--primary)`, `var(--primary-hi)`, `var(--red)`, and `var(--red-hi)` instead of static hex values.
  - Refactor ranking podium highlight in `apps/web/src/app/ranking/page.tsx` and account hero gradient in `apps/web/src/app/account/page.tsx` to consume dynamic primary accent variables.
- **Rehydration and Persistence Alignment**:
  - Ensure `apps/web/src/stores/settingsStore.ts` rehydrates `colorX` and `colorO` from localStorage cleanly without flash of unstyled colors.
- **Automated Color Propagation Tests**:
  - Add tests in `apps/web` asserting that changing `colorX` updates CSS custom properties on `document.documentElement` and that UI components reflect the updated primary color.

## Capabilities

### Modified Capabilities
- `ui-design-system`: Extend `Dynamic Color Accent Propagation` requirement to mandate full parity in the web application, ensuring all avatar gradients, chips, badges, and player card indicators dynamically react to Player X and Player O color customization.

## Impact

- **Web Hooks & Stores**: `apps/web/src/hooks/useSettingsDomSync.ts`, `apps/web/src/stores/settingsStore.ts`.
- **Web Views & Components**: `apps/web/src/app/play/page.tsx`, `apps/web/src/app/lobby/page.tsx`, `apps/web/src/app/ranking/page.tsx`, `apps/web/src/app/account/page.tsx`, `apps/web/src/components/game/ResultPlayerCard.tsx`.
- **Tests**: `apps/web/src/hooks/__tests__/useSettingsDomSync.test.ts`.
