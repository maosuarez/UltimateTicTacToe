## Why

In the Achievements view (`AchievementsPage.tsx`), achievement titles and descriptions are currently rendered in Spanish even when the application language is set to English. This happens because achievement rows originate from the database seed table where names and descriptions were written in Spanish (`'Primera sangre'`, `'Gana tu primera partida'`, etc.), and the frontend renders them directly (`a.name`, `a.description`) without passing through the i18n translation system. Additionally, the page chrome (header, progress labels, unlocked status, and relative timestamps) contains unlocalized strings.

## What Changes

- Add complete achievement catalog localization entries for all 14 achievements (`name` and `description`) to both `apps/desktop/src/locales/en.json` and `apps/desktop/src/locales/es.json` under an `achievements.items` dictionary.
- Add localized UI string keys in `en.json` and `es.json` for Achievements page chrome (e.g. `achievements.totalProgress`, `achievements.unlockedCount`, `achievements.unlockedChip`, `achievements.lockedChip`, relative time strings).
- Update `apps/desktop/src/pages/AchievementsPage.tsx` to use `useTranslation()` (`t(...)`), resolving achievement names and descriptions via `t(`achievements.items.${a.id}.name`, { defaultValue: a.name })` and `t(`achievements.items.${a.id}.description`, { defaultValue: a.description })`.
- Mirror localization support in `apps/web/src/app/achievements/page.tsx` with English defaults and proper i18n structure.
- Add test coverage in `localeParity.test.ts` verifying that all achievement IDs in the catalog have localized keys in both `en.json` and `es.json`.

## Capabilities

### Modified Capabilities
- `ui-design-system/i18n`: Extend the centralized i18n dictionary requirement to cover achievement catalog items and achievement view status text, ensuring dynamic resolution according to the selected user language.

## Impact

- **Desktop Locales**: `apps/desktop/src/locales/en.json`, `apps/desktop/src/locales/es.json`.
- **Desktop Views**: `apps/desktop/src/pages/AchievementsPage.tsx`.
- **Web Views**: `apps/web/src/app/achievements/page.tsx`.
- **Tests**: `apps/desktop/src/locales/__tests__/localeParity.test.ts`, `apps/desktop/src/pages/__tests__/AchievementsPage.test.tsx`.
