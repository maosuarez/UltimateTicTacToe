## Why

Currently, the application maintains separate `username` and `display_name` fields in user profiles, leading to confusing discrepancies where updating a username does not update the "Nombre Visible" (Display Name) in Settings, and different screens (Home, Profile, Match Views, Rankings, Friends, and Navigation Header) inconsistently display either an outdated display name or the username. The user identity model requires that `username` and `display_name` be unified and identical across the database, services, stores, and user interface, ensuring the user's chosen username is consistently presented everywhere as their visible identity.

## What Changes

- **Database Trigger & Migration Synchronization**: Add a PostgreSQL migration and update database triggers (`handle_new_user` and `BEFORE UPDATE` on `public.profiles`) to guarantee that `display_name` is always synchronized to match `username` (`display_name = username`), and backfill existing profile records where `display_name != username`.
- **Client Profile Update Unification**: Update `userStore.ts` and `supabase.service.ts` (both Desktop and Web) so that updating the username (`updateUsername`) automatically updates both `username` and `displayName` to the exact same value.
- **Account Settings UI Simplification**: Streamline the Account settings row in `SettingsPage.tsx` and web `settings/page.tsx` so the username and visible name are unified into a single coherent identity control (`@username`), eliminating misleading desynchronized fields.
- **Consistent Identity Display Across Views**: Standardize profile name rendering across Home greeting, sidebar navigation avatar label, friends list, leaderboards/rankings, tournament rosters, and match overlays to consistently present `profile.username` (with `@username` or formatted username) without falling back to stale custom display names.

## Capabilities

### New Capabilities
<!-- None -->

### Modified Capabilities
- `cloud-backend`: Update user profile modification and registration requirements to mandate that `display_name` and `username` remain strictly identical across profile creation, updates, and persistence.
- `ui-design-system`: Update identity presentation requirements across screens, navigation components, and account settings to display the unified username as the sole visible user handle.

## Impact

- **Affected Code**:
  - `supabase/migrations/` (new migration for trigger and backfill synchronization)
  - `apps/desktop/src/stores/userStore.ts` & `apps/web/src/stores/userStore.ts`
  - `apps/desktop/src/services/supabase.service.ts` & `apps/web/src/services/supabase.service.ts`
  - `apps/desktop/src/pages/SettingsPage.tsx` & `apps/web/src/app/settings/page.tsx`
  - `apps/desktop/src/components/settings/UsernameEditor.tsx`
  - Profile presentation call sites in `HomePage.tsx`, `App.tsx`, `Sidebar.tsx`, `FriendsPage.tsx`, `RankingPage.tsx`, `ProfilePage.tsx`
- **APIs & Types**: `UserProfile` contracts maintain `username` and `displayName` fields for backward compatibility, with invariant `displayName === username`.
- **Dependencies**: None.
- **Breaking Changes**: None. Backwards-compatible unification of identity fields.
