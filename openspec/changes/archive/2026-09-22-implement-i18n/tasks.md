## 1. Setup and Dependencies

- [x] 1.1 Install `i18next` and `react-i18next` via `pnpm` and verify package installation succeeds.
- [x] 1.2 Create the base translation dictionaries (e.g. `en.json` and `es.json`) in the project and verify they can be imported.
- [x] 1.3 Configure the `i18n` instance in a new service/utility file and verify it initializes without errors.
- [x] 1.4 Wrap the root application component with `I18nextProvider` (if necessary) or verify that the global instance is available to React components.

## 2. Preference Persistence (Storage Adapter)

- [x] 2.1 Create a generic storage adapter interface for settings persistence.
- [x] 2.2 Implement the Tauri storage adapter (desktop) and verify it successfully saves/loads a dummy key via IPC or Tauri plugin.
- [x] 2.3 Implement the Web (`localStorage`) storage adapter and verify it saves/loads data correctly in the browser.
- [x] 2.4 Implement the Mobile (`AsyncStorage` or equivalent) storage adapter and verify it compiles and runs cleanly in the mobile target.
- [x] 2.5 Create a Zustand `useSettingsStore` utilizing the appropriate storage adapter, and verify state changes persist across reloads.

## 3. Desktop UI Implementation

- [x] 3.1 Implement a Language Switcher UI component and verify it renders correctly in the settings menu.
- [x] 3.2 Extract hardcoded strings from Desktop Navigation / Sidebar components and verify they render correctly using translation hooks.
- [x] 3.3 Extract hardcoded strings from Game components (Lobby, Play view, Create/Join) and verify they switch dynamically when language is changed.
- [x] 3.4 Extract hardcoded strings from Auth / Profile components and verify translated text displays correctly.

## 4. Web and Mobile Refinements

- [x] 4.1 Test the web application locally, ensure fallback to English works, and verify changing language persists in `localStorage`.
- [x] 4.2 Test the mobile layout with translated strings (especially longer Spanish words) and verify no text clipping or layout overflow occurs on the game board and menus.
- [x] 4.3 Update unit tests that rely on strict string matching to mock the translation provider or use translation keys, and verify all tests pass.

