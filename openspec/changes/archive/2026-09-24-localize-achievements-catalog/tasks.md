## 1. Dictionaries & Parity Tests

- [x] 1.1 Add achievement catalog translations (names and descriptions for all 14 achievements) and UI chrome keys to `apps/desktop/src/locales/en.json`.
- [x] 1.2 Add corresponding Spanish translations for all 14 achievements and UI chrome keys to `apps/desktop/src/locales/es.json`.
- [x] 1.3 Extend `apps/desktop/src/locales/__tests__/localeParity.test.ts` to assert that all 14 achievement catalog IDs define both `name` and `description` in both `en.json` and `es.json`.

## 2. Desktop Achievements View Integration

- [x] 2.1 Update `apps/desktop/src/pages/AchievementsPage.tsx` to use `useTranslation()`, resolving `{a.name}` and `{a.description}` through `t(`achievements.items.${a.id}.name`, { defaultValue: a.name })` and `t(`achievements.items.${a.id}.description`, { defaultValue: a.description })`.
- [x] 2.2 Localize all UI chrome in `AchievementsPage.tsx` (header, back button, total progress, unlock chips, and relative time labels).
- [x] 2.3 Add unit test in `apps/desktop/src/pages/__tests__/AchievementsPage.test.tsx` verifying that cards render English titles and descriptions when the active locale is English.

## 3. Web View & Verification

- [x] 3.1 Update `apps/web/src/app/achievements/page.tsx` with localized dictionary mappings or English fallback strings for achievements.
- [x] 3.2 Run desktop and web test suites (`pnpm --filter @ultimate-tricki/desktop test` and `pnpm --filter @ultimate-tricki/web test`) to confirm zero regressions and 100% test pass.
