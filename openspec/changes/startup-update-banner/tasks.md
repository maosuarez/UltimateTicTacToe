# Tasks: Startup Update Notification Banner

## 1. Localization & Updater State Management

- [ ] 1.1 Add i18n translation strings for the update banner, call-to-action ("Actualízala ya para que funcione de la mejor manera"), changelog view, and 1-click update buttons in both `apps/desktop/src/locales/en.json` and `apps/desktop/src/locales/es.json`, verifying with `pnpm --filter desktop test localeParity`.
- [ ] 1.2 Implement `apps/desktop/src/stores/updaterStore.ts` using Zustand to manage updater status, version details, changelog notes, download progress, banner dismissal, and updater actions (`checkForUpdate`, `installUpdate`, `dismissBanner`).
- [ ] 1.3 Create unit tests in `apps/desktop/src/stores/__tests__/updaterStore.test.ts` to verify state transitions (checking, available with changelog notes, downloading with progress, error, and dismissal), and run `pnpm --filter desktop test updaterStore`.

## 2. Banner Component & UX

- [ ] 2.1 Implement `apps/desktop/src/components/ui/UpdateBanner.tsx` presenting the notification banner, the motivational prompt to update, version badge, collapsible changelog details, one-click update trigger, and dismiss button.
- [ ] 2.2 Create unit tests in `apps/desktop/src/components/ui/__tests__/UpdateBanner.test.tsx` validating that the banner renders when an update is available, displays changelog notes, responds to dismiss, and displays the progress bar during download.

## 3. Application Integration & Verification

- [ ] 3.1 Mount `UpdateBanner` in `apps/desktop/src/App.tsx` and trigger the startup update check on desktop launch via `useEffect`.
- [ ] 3.2 Refactor `apps/desktop/src/pages/SettingsPage.tsx` to consume `useUpdaterStore` rather than isolated hook state, ensuring parity between banner actions and settings actions.
- [ ] 3.3 Verify full project compilation and test suite passing via `pnpm --filter desktop tsc --noEmit` and `pnpm --filter desktop test`.
