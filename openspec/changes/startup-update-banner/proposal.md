# Proposal: Startup Update Banner (Actualización Disponible)

## Why

Currently, desktop application updates are only checked when a user manually navigates to `Settings > Application`. Players running older builds of Ultimate Tic Tac Toe miss out on bug fixes, performance improvements, and new features because there is no automatic notification on app launch.

When launching the desktop application, players need immediate, non-intrusive visibility into newly released versions, along with a concise summary of changes (changelog / release notes) and a fast, frictionless 1-click update path that downloads, installs, and restarts the app seamlessly.

## What Changes

- **Automatic Startup Update Check**: On desktop application initialization (`App.tsx`), trigger a non-blocking background update check via `@tauri-apps/plugin-updater`.
- **Global Updater State Management**: Centralize updater status, version details, changelog/release notes, download progress, and actions in a Zustand store (`updaterStore.ts`) to avoid duplicated hook state between startup banners and the settings page.
- **Startup Update Banner Component (`UpdateBanner.tsx`)**:
  - Displays a clean, prominent banner at the top of the application when an update is ready.
  - Presents a compelling call to action: *"Actualízala ya para que funcione de la mejor manera"* (with bilingual i18n support in `es` and `en`).
  - Displays the target version and a collapsible or formatted concise summary of what changed in that release (parsed from the update's release notes body).
  - Provides a single-click *"Actualizar ahora"* action with inline download progress (`0% - 100%`) and automatic app relaunch upon completion.
  - Offers a lightweight dismiss / "Later" option so players in a rush or entering an active session can dismiss the banner for the current session.
- **Graceful Web Degradation**: On web deployments (`apps/web`), the updater check and banner are safely omitted or no-op'd without runtime errors or bundle bloat.

## Non-goals

- Forcing mandatory blocking updates that lock the user out of the app before updating.
- Modifying the remote updater manifest backend or Minisign key generation (the current Vercel manifest and GitHub release infrastructure is already operational).
- Adding auto-updater checks to `apps/web` (web is continuously deployed via Vercel).

## Capabilities

### New Capabilities
*(None)*

### Modified Capabilities
- `desktop-native`: Introduces requirements for automated startup update checks, release notes presentation, and 1-click desktop in-place upgrade lifecycle.

## Impact

- **Frontend (`apps/desktop`)**:
  - `src/stores/updaterStore.ts`: New store or state abstraction wrapping Tauri updater state and actions.
  - `src/components/ui/UpdateBanner.tsx`: New visual banner component.
  - `src/App.tsx`: Mounts the banner and triggers the startup check.
  - `src/pages/SettingsPage.tsx`: Refactored to leverage `updaterStore` for consistent state.
  - `src/locales/en.json` & `src/locales/es.json`: Localization strings for the update banner, prompt, and actions.
- **Dependencies**: Uses existing `@tauri-apps/plugin-updater` and `@tauri-apps/plugin-process`. No new third-party npm packages or Rust crates required.
