## Why

The desktop application already supports bilingual internationalization (English and Spanish) with dynamic in-app switching and persistent user preference. However, the web application (`apps/web`) currently lacks i18n support entirely: all page titles, navigation labels, buttons, and settings are hardcoded in English, the language selection control is absent from the web Settings page, and `apps/web` has no `i18next` / `react-i18next` integration. This creates an inconsistent user experience for Spanish-speaking players across platforms.

## What Changes

- Add `i18next` and `react-i18next` to `apps/web/package.json` dependencies.
- Create an i18n initialization service and provider in `apps/web/src/services/i18n.ts` and `apps/web/src/components/layout/I18nProvider.tsx` sharing the translation dictionaries (`en.json` and `es.json`) across desktop and web.
- Update `apps/web/src/stores/settingsStore.ts` to include `language: 'en' | 'es'` and `setLanguage: (lang) => void`, syncing with `setAppLanguage` and persisted storage.
- Add the Language selection row (English / Español) to `apps/web/src/app/settings/page.tsx` under Appearance settings.
- Refactor all primary web navigation and views to resolve text dynamically with `useTranslation()` (`t(...)`):
  - Sidebar: `Home`, `Play`, `Create Game`, `Join Game`, `Current Lobby`, `Achievements`, `Global Ranking`, `Friends`, `Saved Replays`.
  - Pages: Home, Play, Create, Join, Lobby, Settings, Achievements, Friends, Ranking, Replays, Profile, Account/Auth.

## Capabilities

### Modified Capabilities
- `ui-design-system/i18n`: Enforce web application compliance with the centralized i18n dictionary, dynamic language switcher, and language preference persistence requirements.

## Impact

- **Web Dependencies**: `apps/web/package.json` (`i18next`, `react-i18next`).
- **Web Stores & Services**: `apps/web/src/stores/settingsStore.ts`, `apps/web/src/services/i18n.ts`.
- **Web Layout**: `apps/web/src/app/layout.tsx`, `apps/web/src/components/layout/I18nProvider.tsx`, `apps/web/src/components/layout/Sidebar.tsx`.
- **Web Pages**: `apps/web/src/app/**/page.tsx`.
- **Tests**: Add unit tests verifying web language switching and dictionary completeness.
