## 1. Database Schema Synchronization & Migration

- [x] 1.1 Create migration `supabase/migrations/20260923143032_unify_username_and_display_name.sql` (version as recorded in the remote migration history) adding trigger `trg_sync_profile_display_name` to synchronize `display_name = username` on insert/update of `public.profiles`, and verify migration syntax.
- [x] 1.2 Include a backfill query in the migration updating all existing profile records (`UPDATE public.profiles SET display_name = username WHERE display_name IS DISTINCT FROM username`) and verify query correctness.

## 2. Client Stores & Services Synchronization

- [x] 2.1 Update `updateUsername` in `apps/desktop/src/stores/userStore.ts` to pass `{ username, displayName: username }` to `supabaseService.profile.updateProfile` and update the store profile state with matching `username` and `displayName`, verified via unit tests.
- [x] 2.2 Update `apps/web/src/stores/userStore.ts` with matching dual `username` and `displayName` update synchronization.
- [x] 2.3 Verify `supabase.service.ts` in desktop and web ensures that any profile update containing `username` automatically mirrors it to `display_name` when `displayName` is omitted.

## 3. UI Presentation & Account Settings Unification

- [x] 3.1 Refactor Account settings in `apps/desktop/src/pages/SettingsPage.tsx` to unify "Nombre de usuario" and "Nombre Visible" into a single coherent identity control showing `@username` with `UsernameEditor`, removing the redundant out-of-sync display name row.
- [x] 3.2 Update web Account settings in `apps/web/src/app/settings/page.tsx` with matching unified username/visible name presentation.
- [x] 3.3 Verify and standardize profile name display across `HomePage.tsx`, `App.tsx`, `Sidebar.tsx`, `FriendsPage.tsx`, `RankingPage.tsx`, and `ProfilePage.tsx` so the unified username is consistently displayed everywhere.

## 4. Automated Verification & Regression Tests

- [x] 4.1 Add or update unit tests in `apps/desktop/src/stores/__tests__/userStore.test.ts` (or relevant test suite) verifying that modifying username synchronizes both `username` and `displayName`.
- [x] 4.2 Run project type check (`pnpm tsc --noEmit`) and workspace tests (`pnpm test`) to verify zero regressions.
