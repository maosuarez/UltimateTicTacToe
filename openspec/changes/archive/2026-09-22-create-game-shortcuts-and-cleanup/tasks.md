## 1. Templates Elimination & Storage Cleanup

- [x] 1.1 Remove `GameTemplate` types, `loadTemplates`, `saveTemplates`, template states, "Save as template" button, and "My Templates" card from `apps/desktop/src/pages/CreatePage.tsx`, and add legacy localStorage cleanup. Verify component renders cleanly without template UI.
- [x] 1.2 Remove `GameTemplate` types, `loadTemplates`, `saveTemplates`, template states, "Save as template" button, and "My Templates" card from `apps/web/src/app/create/page.tsx`, and add legacy localStorage cleanup. Verify web create page renders cleanly without template UI.

## 2. OS-Adaptive & Interactive Keyboard Shortcuts

- [x] 2.1 Implement `isMacPlatform()` utility helper and update `CreatePage.tsx` (desktop) to display `⌘` / `Cmd` on macOS and `Ctrl` on Windows/Linux. Verify modifier label dynamically adapts.
- [x] 2.2 Update `page.tsx` (web) to display `⌘` / `Cmd` on macOS and `Ctrl` on Windows/Linux using the platform detection helper. Verify modifier label dynamically adapts on web.
- [x] 2.3 Refactor keyboard listeners in desktop and web create views with `e.preventDefault()`, guard against disabled state, and make the shortcut card rows clickable buttons with hover states. Verify pressing Enter/Esc and clicking shortcut rows triggers match creation or returns to Home.

## 3. Verification & Tests

- [x] 3.1 Update unit tests for CreatePage in desktop (`apps/desktop/src/pages/__tests__/`) and web to test shortcut interactions and verify zero references to templates.
- [x] 3.2 Run typechecks and test suite (`pnpm -r typecheck` and `pnpm test`). Verify zero regressions.
