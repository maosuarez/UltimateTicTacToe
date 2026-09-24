## Why

While the desktop application supports dynamic switching between dark, light, and system themes, the web application (`apps/web`) currently lacks light theme implementation. Although `settingsStore` persists the user's `theme` preference and `/settings` displays the theme selector, `useSettingsDomSync` never updates the `data-theme` attribute on `<html>`, and `apps/web` does not define `[data-theme="light"]` token overrides. As a result, web users selecting "Light" or "System" remain permanently stuck in dark mode across all views.

## What Changes

- Consolidate design system color tokens so that `[data-theme="light"]` overrides (backgrounds, surfaces, cards, borders, text, overlays, and status tones) are provided in `@ultimate-tricki/ui/tokens.css` and `apps/web/src/app/globals.css`, achieving 100% visual parity with desktop.
- Update `apps/web/src/hooks/useSettingsDomSync.ts` to subscribe to `theme` ('dark' | 'light' | 'system') from `settingsStore` and dynamically apply the `data-theme` attribute to `document.documentElement`, including dynamic media query listeners for OS `prefers-color-scheme` changes when 'system' is selected.
- Add an inline theme initialization script in `apps/web/src/app/layout.tsx` to read persisted settings from localStorage prior to hydration, preventing flashes of dark theme on light-mode users.
- Audit and adjust all web views (Home, Play, Create, Join, Lobby, Settings, Achievements, Friends, Ranking, Replays, Profile, Account/Auth) to ensure clean contrast, legible typography, proper modal backdrops, and seamless aesthetics in both light and dark modes.

## Capabilities

### Modified Capabilities
- `ui-design-system`: Extend design system theme requirements to explicitly mandate cross-platform light, dark, and system theme parity across both desktop and web applications, ensuring all views dynamically adapt their visual tokens.

## Impact

- **Shared UI Package**: `packages/ui/src/tokens.css` (centralized `[data-theme="light"]` token definition).
- **Web App**:
  - `apps/web/src/hooks/useSettingsDomSync.ts`
  - `apps/web/src/app/globals.css`
  - `apps/web/src/app/layout.tsx`
  - `apps/web/src/app/settings/page.tsx`
- **Tests**: Add unit and integration tests in `apps/web/src/hooks/__tests__/useSettingsDomSync.test.ts` and `packages/ui`.
