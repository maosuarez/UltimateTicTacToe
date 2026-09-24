## 1. DOM Sync and Token Derivation

- [x] 1.1 Update `apps/web/src/hooks/useSettingsDomSync.ts` to derive `--red-hi` and `--red-dim` dynamically using `color-mix()` alongside `--red` and the full `buildAccentVars(colorX)` suite.
- [x] 1.2 Add `onRehydrateStorage` in `apps/web/src/stores/settingsStore.ts` to ensure persisted colors apply immediately upon rehydration.

## 2. Component Gradient and Accent Refactoring

- [x] 2.1 Refactor Player avatar gradients in `apps/web/src/app/play/page.tsx` and `apps/web/src/app/lobby/page.tsx` to use dynamic CSS variables (`var(--blue)`, `var(--red)`) instead of static `#3B82F6` and `#EF4444`.
- [x] 2.2 Refactor `apps/web/src/components/game/ResultPlayerCard.tsx` to use dynamic gradients derived from `var(--blue)` and `var(--red)` with `color-mix()`.
- [x] 2.3 Refactor ranking podium user card in `apps/web/src/app/ranking/page.tsx` and account hero in `apps/web/src/app/account/page.tsx` to reference `var(--blue)` and `var(--primary)`.

## 3. Automated Verification and Build

- [x] 3.1 Create unit tests in `apps/web/src/hooks/__tests__/useSettingsDomSync.test.ts` verifying that `colorX` and `colorO` updates modify all CSS custom properties on `document.documentElement`.
- [x] 3.2 Run web test suite with `pnpm --filter @ultimate-tricki/web test` and verify all tests pass.
- [x] 3.3 Run TypeScript validation and production build (`pnpm --filter @ultimate-tricki/web build`) and verify clean compilation.
