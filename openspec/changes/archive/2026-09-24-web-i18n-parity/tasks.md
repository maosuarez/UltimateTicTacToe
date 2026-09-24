## 1. Dependencies and Locale Infrastructure

- [x] 1.1 Add `i18next` and `react-i18next` to `apps/web/package.json` using `pnpm` and verify installation.
- [x] 1.2 Create `apps/web/src/locales/` with `index.ts`, `en.json`, and `es.json` mirroring desktop dictionaries, and verify files load properly.
- [x] 1.3 Create `apps/web/src/services/i18n.ts` initializing `i18next` with `react-i18next`, fallback language `'en'`, and exporting `setAppLanguage`.

## 2. Store Integration and Root Layout

- [x] 2.1 Update `apps/web/src/stores/settingsStore.ts` with `language: 'en' | 'es'`, `setLanguage`, and `onRehydrateStorage` sync with `setAppLanguage`.
- [x] 2.2 Create `apps/web/src/components/layout/I18nProvider.tsx` and mount it in `apps/web/src/app/layout.tsx`.
- [x] 2.3 Create unit tests in `apps/web/src/stores/__tests__/settingsStore.test.ts` and `apps/web/src/services/__tests__/i18n.test.ts` verifying language updates and store rehydration.

## 3. Settings UI and Sidebar Navigation Parity

- [x] 3.1 Update `apps/web/src/app/settings/page.tsx` to include the Language switcher control under the Appearance section, reacting to `language` state.
- [x] 3.2 Refactor `apps/web/src/components/layout/Sidebar.tsx` to use `useTranslation()` (`t('nav....')`) for all navigation items and section titles.
- [x] 3.3 Update or create tests for `Sidebar.tsx` verifying navigation labels render correctly in English and Spanish.

## 4. Primary Web Views Localization

- [x] 4.1 Localize Home page (`apps/web/src/app/page.tsx`) and Achievements page (`apps/web/src/app/achievements/page.tsx`) using `useTranslation()`.
- [x] 4.2 Localize Multiplayer views: Create (`apps/web/src/app/create/page.tsx`), Join (`apps/web/src/app/join/page.tsx`), and Lobby (`apps/web/src/app/lobby/page.tsx`).
- [x] 4.3 Localize Ranking (`apps/web/src/app/ranking/page.tsx`), Replays (`apps/web/src/app/replays/page.tsx`), and Profile (`apps/web/src/app/profile/page.tsx`).

## 5. Verification and Full Build Validation

- [x] 5.1 Run web unit and component test suites with `pnpm --filter @ultimate-tricki/web test` and verify all tests pass.
- [x] 5.2 Run TypeScript check and production build (`pnpm --filter @ultimate-tricki/web build`) and verify clean compilation without warnings or hydration errors.
