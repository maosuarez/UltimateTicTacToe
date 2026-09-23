## Context

- Supabase holds `profiles` (username, display name, rating, created_at), `user_stats` (total_matches), `matches`, `ai_models`, `tournament_results` and `online_tournaments`. RLS limits most reads to the caller's own rows, so aggregate metrics are not readable from the client today.
- Guest accounts are Supabase anonymous users (`auth.users.is_anonymous = true`).
- Privileged reads in this project already go through `SECURITY DEFINER` RPCs that check `auth.uid()` and raise the error code as the message text (e.g. `register_ai_model`). Grants name `anon` explicitly because the project's default privileges grant it access.
- The web app downloads come from GitHub Releases (`apps/web/src/services/github.service.ts`, server-side, repo from `GITHUB_REPO`). The desktop app has no GitHub client yet.
- The AI Builder can already load an IR onto the canvas (`aiBuilderStore.loadFromIr`) and validate raw IR node kinds (`unknownKindIssues`, `parseSavedIr`), and saving/registration runs through `useSaveModel`.
- Settings is a single page with a `SECTIONS` list and one component per section (`SettingsPage.tsx`).

## Goals / Non-Goals

**Goals:**
- Every admin read is authorized on the server; the client flag only drives visibility.
- Metrics are exact counts computed at request time (the data is small).
- Model import reuses the builder's existing validation and save path; nothing new can bypass them.

**Non-Goals:**
- Caching or materialized metrics tables.
- Admin writes of any kind besides recording download events (which anyone can do).

## Decisions

### D1. Admin set as a table, not a column or a JWT claim
`public.app_admins (user_id uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE, granted_at timestamptz)`, RLS on with **no** policies, and `REVOKE ALL` from `anon`/`authenticated`. A `SECURITY DEFINER` function `public.is_admin()` returns `EXISTS (SELECT 1 FROM app_admins WHERE user_id = auth.uid())` and is executable by `authenticated`. The migration seeds the admin with `INSERT ... SELECT id FROM profiles WHERE username = 'maosuarez' ON CONFLICT DO NOTHING`.
*Alternatives:* an `is_admin` column on `profiles` (profiles is user-updatable in places, so a column is easier to leak write access to); a custom JWT claim (needs an auth hook and token refresh, more moving parts for one user).

### D2. Admin reads only through RPCs guarded by `is_admin()`
Each admin RPC starts with `IF NOT public.is_admin() THEN RAISE EXCEPTION 'NOT_ADMIN'; END IF;`:
- `admin_usage_metrics() → jsonb`: totals and last-30-days counts of registered users, guests, finished matches (`result <> 'abandoned'`), registered models, uploaded tournament results and online tournaments.
- `admin_list_users(p_search text, p_include_guests boolean, p_limit int, p_offset int) → jsonb`: rows of username, display name, created_at, rating, `user_stats.total_matches`, count of `ai_models` by creator; plus the total count for paging. Search is `username ILIKE p_search || '%'` with the search text escaped. `p_limit` is capped at 50. No email or auth fields are returned.
- `admin_download_metrics() → jsonb`: total and last-30-days counts overall and by platform.
All are `REVOKE ... FROM PUBLIC, anon` and `GRANT ... TO authenticated`.
*Alternative:* RLS `SELECT` policies with `is_admin()` on each table. Rejected: it widens direct table access and the metrics need aggregates across tables anyway.

### D3. Download events are insert-only through a validating RPC
`public.download_events (id bigserial, platform text CHECK (platform IN ('windows','macos','linux')), asset_name text CHECK (char_length BETWEEN 1 AND 200), release_tag text CHECK (char_length BETWEEN 1 AND 64), created_at timestamptz DEFAULT now())`, RLS on, no policies, all table privileges revoked. `public.record_download_event(p_platform, p_asset_name, p_release_tag)` is `SECURITY DEFINER`, validates its inputs, inserts one row, and is executable by `anon` and `authenticated`. No user id or IP is stored.
The web app calls it from the download links' `onClick` as a fire-and-forget request (errors are swallowed), and the browser follows the `href` normally, so the download is never delayed.
*Alternatives:* counting through a server-side redirect route (would delay the download and depend on the web server); insert policy for `anon` on the table (lets clients write arbitrary columns).

### D4. GitHub download counts through an admin-gated web route
The releases repo is private, so the unauthenticated GitHub API returns 404 and the desktop app cannot read release metadata itself (a token must never ship in the binary). The web app already holds a server-side `GITHUB_TOKEN` (`apps/web/src/services/github.service.ts`), so a Route Handler `GET /api/admin/release-downloads` lists the releases, sums `download_count` per asset and release (`summarizeReleaseDownloads`), and answers only when the caller sends `Authorization: Bearer <Supabase access token>` of an admin: the route calls `is_admin()` as that user (`supabaseService.admin.isAdminWithToken`) and returns 401 without a token, 403 `NOT_ADMIN` for non-admins and 502 when GitHub fails. It answers CORS preflights only for the Tauri origins. The desktop `githubReleases.service.ts` calls it via `VITE_WEB_APP_URL`, results are fetched only when the Downloads panel opens, and any failure degrades to "GitHub counts unavailable".
*Alternatives:* the public GitHub API from the desktop (repo is private: always unavailable); an Edge Function with a token (extra secret and deployment while the web server already has one).

### D5. Client layering
- `packages/types/src/admin.ts`: `AdminUsageMetrics`, `AdminUserRow`, `AdminUserPage`, `DownloadMetrics`, `GithubReleaseDownloads`, `AdminErrorCode = 'NOT_ADMIN'`.
- `supabase.service.ts` (desktop) gains `admin.isAdmin()`, `admin.usageMetrics()`, `admin.listUsers(...)`, `admin.downloadMetrics()`; the web `supabase` service gains `downloads.record(...)` and the server-side `admin.isAdminWithToken(token)` used by the D4 route.
- `adminStore` (Zustand, devtools, not persisted) holds `isAdmin: boolean | null`, the loaded metrics, user page and errors. It refreshes `isAdmin` whenever the session changes, and resets to `null` on sign-out.
- Hooks `useAdmin`, `useAdminUsers`, `useAdminDownloads` expose data to components. Components live in `src/components/settings/admin/`, each ≤ 150 lines.
- `SettingsPage` adds the `admin` section to `SECTIONS` only when `isAdmin === true`.

### D6. Model import through the existing builder path
A pure util `parseImportedModel(text: string): { ok: true; ir: IrModel } | { ok: false; message: string }` checks size (≤ 64 KiB), JSON syntax, top-level shape via `parseSavedIr`, node kinds via `unknownKindIssues` (which names removed black-box blocks), and then compiles `irToBuilderGraph(ir)` with `compileGraphToIr`, returning the first error message. On success the admin panel calls `aiBuilderStore.loadFromIr(ir)` (after a click-again confirmation when the canvas has blocks) and navigates to the AI Builder. `signed_by` in the imported JSON is ignored: the normal save flow signs with the current user.

## Risks / Trade-offs

- [Anyone can spam `record_download_event`] → Inputs are validated and rows are tiny; counts are labeled "download clicks". Rate limiting can be added later without changing the spec.
- [Username `maosuarez` changes before the migration runs] → The seed resolves the id at migration time; if no row matches, the migration inserts nothing and the owner adds the id with SQL. The task list verifies the seed.
- [GitHub API rate limit or outage, or the web route unreachable] → The panel degrades to web clicks only, as the spec requires. The route caches GitHub responses for 5 minutes.
- [Metrics queries grow slow as data grows] → Counts are index-friendly (`created_at`); caching is a later concern.

## Migration Plan

1. Apply the migration (tables, functions, grants, admin seed) to the remote project with the Supabase connector, then verify: `is_admin()` is true for `maosuarez` and false for another account, admin RPCs raise `NOT_ADMIN` for non-admins, and `record_download_event` works for `anon`.
2. Ship the web change (download recording) and the desktop change (Admin section).
3. Rollback: drop the admin RPCs and tables; the rest of the app does not depend on them.
