## 1. Database

- [x] 1.1 Write `supabase/migrations/<timestamp>_admin_console.sql`: `app_admins` (RLS on, no policies, privileges revoked), `is_admin()`, seed `maosuarez`, `download_events` (checks, RLS on, no policies) and `record_download_event(...)` for `anon`/`authenticated`. Verify by reviewing the SQL against design D1–D3 and that it is idempotent.
- [x] 1.2 Add to the same migration `admin_usage_metrics()`, `admin_list_users(...)` and `admin_download_metrics()`, each raising `NOT_ADMIN` for non-admins, `p_limit` capped at 50, search input escaped, no email/auth fields returned. Verify by review against the `admin-console` spec.
- [x] 1.3 Apply the migration to the remote project with the Supabase connector. Verify with SQL: `app_admins` contains the `maosuarez` id; each admin RPC raises `NOT_ADMIN` when run with a non-admin JWT claim and returns data with the admin claim; `record_download_event` inserts one row as `anon`; direct `SELECT` on `download_events` and `app_admins` returns nothing for `authenticated`.

## 2. Types and services

- [x] 2.1 Add `packages/types/src/admin.ts` (usage metrics, user row/page, download metrics, GitHub release downloads, `AdminErrorCode`) and export it. Verify with `pnpm tsc --noEmit`.
- [x] 2.2 Add `admin.*` methods to the desktop `supabase.service.ts` with typed mappers and `NOT_ADMIN` mapping. Verify with unit tests in `services/__tests__/supabase.admin.test.ts` (mocked client: payload mapping, error mapping, `p_limit` cap).
- [x] 2.3 Add the admin-gated web route `GET /api/admin/release-downloads` (server-side GitHub token, `is_admin()` check with the caller's Supabase token, sums per asset/release, CORS for Tauri origins) and the desktop `githubReleases.service.ts` that calls it via `VITE_WEB_APP_URL` (design D4: the releases repo is private). Verify with unit tests for the route (401/403/200/502) and the desktop service using a mocked `fetch`, including the error path.
- [x] 2.4 Add `downloads.record(...)` to the web Supabase service (fire-and-forget, errors swallowed). Verify with a unit test that a rejected RPC does not throw.

## 3. Web download recording

- [x] 3.1 Record an event from every desktop download link in `DesktopInstallBanner` and the `/settings` all-platforms list without blocking navigation. Verify with the updated `DesktopInstallBanner.test.tsx` (click calls `downloads.record` with platform, asset and tag; `href` unchanged).

## 4. Desktop admin state and model import

- [x] 4.1 Add `adminStore` (devtools, not persisted) and `useAdmin` (refresh on session change, reset on sign-out). Verify with store tests: admin, non-admin, signed-out and RPC-error cases.
- [x] 4.2 Add the pure util `parseImportedModel(text)` (size, JSON, shape, node kinds, compile) returning the first plain-language error. Verify with unit tests: valid glass-box model, `minimax` node, malformed JSON, over 64 KiB, uncompilable graph.
- [x] 4.3 Add `useAdminUsers` (search, include guests, paging) and `useAdminDownloads` (Supabase metrics + GitHub, GitHub failure tolerated). Verify with hook tests using mocked services.

## 5. Settings → Admin UI

- [x] 5.1 Add the `admin` Settings section, shown only when `isAdmin === true`, with a panel switcher. Verify with a `SettingsPage` test: shown for admin, hidden for non-admin and while pending.
- [x] 5.2 Build `AdminDownloadsPanel` and `AdminUsageMetricsPanel` (≤ 150 lines each). Verify with component tests rendering fixture metrics and the GitHub-unavailable notice.
- [x] 5.3 Build `AdminUsersPanel` (search, include guests, 50 per page). Verify with a component test for search and paging controls.
- [x] 5.4 Build `AdminImportModelPanel` (paste or file, click-again confirmation when the canvas has blocks, loads the canvas and opens the AI Builder). Verify with a component test: valid import loads the store and navigates; invalid import shows the message and leaves the store unchanged.
- [x] 5.5 Add en/es locale entries for every new string. Verify with the locale parity test.

## 6. Checks

- [x] 6.1 Run `pnpm tsc --noEmit`, `cargo check`, `pnpm test` (desktop and web) and fix regressions. Verify that all pass.
- [x] 6.2 Manual check in the desktop app as `maosuarez` and as a regular user: Admin visible only for the admin; import each model in `docs/reference-models/` and confirm it appears on the canvas unchanged; numbers match SQL counts.
- [x] 6.3 Sync the delta specs into `openspec/specs/` and validate with `openspec validate admin-console-mvp --strict`.
