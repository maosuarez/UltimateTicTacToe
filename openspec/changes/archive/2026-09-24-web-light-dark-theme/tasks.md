## 1. Design Tokens & Styling

- [x] 1.1 Add standardized `[data-theme="light"]` CSS variables to `packages/ui/src/tokens.css` mirroring the desktop token values.
- [x] 1.2 Update `apps/web/src/app/globals.css` to ensure modal backdrops, borders, and utility classes use `var(--overlay)` and theme tokens.

## 2. Web Theme Synchronization Hook & Anti-FOUC

- [x] 2.1 Update `apps/web/src/hooks/useSettingsDomSync.ts` to subscribe to `theme` from `useSettingsStore` and set `data-theme` on `document.documentElement`, adding a media query change listener when `theme === 'system'`.
- [x] 2.2 Add pre-hydration anti-FOUC theme detection script and `suppressHydrationWarning` to `apps/web/src/app/layout.tsx`.
- [x] 2.3 Create unit tests in `apps/web/src/hooks/__tests__/useSettingsDomSync.test.ts` verifying `data-theme` attribute updates when switching between `'dark'`, `'light'`, and `'system'`.

## 3. Web Views Audit & Verification

- [x] 3.1 Audit all web views (Home, Play, Create, Join, Lobby, Settings, Achievements, Friends, Ranking, Replays, Profile, Account/Auth) to ensure contrast and layout styling render cleanly in light mode.
- [x] 3.2 Run TypeScript checks (`pnpm tsc --noEmit`) and web test suite (`pnpm --filter @ultimate-tricki/web test`) to verify zero errors or regressions.
