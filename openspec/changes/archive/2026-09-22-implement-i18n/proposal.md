## Why

The Ultimate Tic Tac Toe application currently lacks internationalization (i18n), limiting its accessibility to a broader, global audience. To expand the user base and provide a localized experience, we need to implement i18n across all views. The implementation will prioritize the desktop platform first, followed by web, and finally mobile, ensuring a systematic and stable rollout of translations.

## What Changes

- Introduce an i18n framework (e.g., `i18next` and `react-i18next`) to manage translations.
- Extract hardcoded text strings from all React components and views into translation dictionaries.
- Implement a language switcher in the settings/UI to allow users to select their preferred language.
- Set up translation files (e.g., JSON) for at least English and Spanish (as an initial baseline).
- Ensure the selected language is persisted across sessions (using Zustand and local storage / Tauri store).
- Prioritize the rollout: Desktop application strings first, then Web specific views, and finally Mobile adaptations.

## Capabilities

### New Capabilities

- `ui-design-system/i18n`: Internationalization framework integration, text extraction, translation management, and language selection UI.

### Modified Capabilities

- `desktop-native`: Update to persist language preferences locally.
- `web-distribution`: Ensure language preferences are persisted via local storage.
- `mobile-native`: Ensure language preferences and UI adaptations for mobile are handled.

## Impact

- **UI Components**: All text-rendering components will be updated to use translation hooks (e.g., `useTranslation`).
- **State Management**: A new Zustand slice or store might be needed for i18n preferences if not handled purely by `i18next`.
- **Dependencies**: Addition of `i18next`, `react-i18next`, and potentially backend/storage bindings for i18n.
- **Testing**: Tests will need to be updated to mock translations or provide a translation provider to avoid breaking snapshot/text assertions.
