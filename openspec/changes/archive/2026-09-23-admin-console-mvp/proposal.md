## Why

The app owner (`maosuarez`) has no way to see how the product is doing: how many people download the desktop app, how many users, matches, models and tournaments exist, or to bring prepared AI Builder models into the app without rebuilding them block by block. Everything today requires raw SQL against Supabase. An admin console inside the desktop app gives the owner these answers and tools, with access decided by the server rather than by the client.

## What Changes

- Add an **admin role** stored in Supabase: a table of admin user ids that can only be changed by SQL/migrations. `maosuarez` is seeded as the first admin. Every admin read goes through `SECURITY DEFINER` RPCs that check `auth.uid()` against that table; the client only uses the flag to show or hide UI.
- Record **web download clicks**: when a visitor clicks a download button of the web app (home banner or the all-platforms list in `/settings`), the web app records an anonymous event (platform, asset name, release tag, timestamp). Anyone may insert; only admins may read.
- Show **GitHub Releases download counts** (per release and asset) next to the recorded web clicks. The releases repo is private, so the counts come from an admin-only web route that uses the web server's GitHub token and checks `is_admin()` for the caller's Supabase token.
- Add an **Admin** section to the desktop Settings page, visible only when the server confirms the current user is an admin, with four panels:
  - **Downloads**: web clicks (totals and last 30 days by platform) and GitHub asset download counts.
  - **Import models**: paste or pick a `.json` file with an AI Builder IR; it is validated with the builder's own compiler and validator, then loaded onto the AI Builder canvas, where it can be saved and registered through the normal save flow.
  - **Users**: paginated list of users (username, display name, created at, rating, matches played, models registered), searchable by username.
  - **Usage metrics**: totals and last-30-days counts of users, matches, registered models and tournaments.
- Localize every new string in English and Spanish.

## Non-goals

- Commercialization analytics (retention, funnels, revenue, cohorts) — later, once real data exists.
- Editing, banning or deleting users, or changing other users' data from the console.
- Granting or revoking admin from the UI (SQL only).
- An admin console in the web or mobile apps.
- Counting installs from the desktop app's first launch.

## Capabilities

### New Capabilities
- `admin-console`: Admin role, admin-only RPCs and data access, download event recording, GitHub release download counts, and the Settings → Admin section (downloads, model import, users, usage metrics).

### Modified Capabilities
- `web-distribution`: The desktop download buttons record an anonymous download event when clicked.

## Impact

- **Database**: new migration with `public.app_admins`, `public.download_events` (insert-only for anon/authenticated, readable only via admin RPCs), `is_admin()`, and admin RPCs for the metrics and the user list.
- **Types**: new admin DTOs in `packages/types`.
- **Desktop**: `supabase.service.ts` (admin methods), a new `adminStore` and hooks, a desktop client for the web's admin release-downloads route, Settings → Admin components, a JSON import path into `aiBuilderStore.loadFromIr`, locales.
- **Web**: download buttons in `DesktopInstallBanner` and `/settings` record events through the web Supabase service; new admin-only route `GET /api/admin/release-downloads`.
- **Security**: all admin data is protected by RLS and `auth.uid()` checks on the server; hiding the tab is cosmetic only.

## Acceptance Criteria

- A non-admin user cannot read any admin data, even by calling the RPCs directly; the calls fail with `NOT_ADMIN`.
- `maosuarez` sees the Admin section in Settings; other users do not see it.
- Clicking a download button on the web inserts one `download_events` row, and the Downloads panel shows it together with the GitHub counts.
- Importing a valid model JSON loads it onto the canvas unchanged (same IR after recompiling); an invalid JSON, or one with a removed or unknown block, is rejected with a clear message and the canvas is left untouched.
- The Users and Usage panels show counts that match direct SQL counts.
- `pnpm tsc --noEmit`, `cargo check` and the test suites pass.
