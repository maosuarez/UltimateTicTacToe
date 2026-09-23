## Context

See `proposal.md` - Why.
The system has historically maintained separate `username` and `display_name` columns in `public.profiles`, but user feedback requires that the username and the visible name must be the exact same everywhere in the app. Currently, editing the username in Settings updates only `profiles.username`, leaving `profiles.display_name` with an outdated value. Consequently, UI components that prioritize `display_name` render stale names, creating confusion.

## Goals / Non-Goals

**Goals:**
- Guarantee that `display_name` is always identical to `username` at all times (in the database, stores, and UI).
- Add a PostgreSQL migration with a `BEFORE INSERT OR UPDATE` trigger on `public.profiles` that sets `NEW.display_name = NEW.username`.
- Backfill all existing database profile rows where `display_name IS DISTINCT FROM username`.
- Update `userStore.ts` (desktop and web) so that `updateUsername` updates both `username` and `displayName` to the new handle.
- Simplify the Account Settings view to show the handle `@username` as the visible identity, removing confusing disjoint display name fields.
- Ensure all views (Home, Sidebar, Profile, Friends, Rankings, Match overlays) consistently display the username.

**Non-Goals:**
- Dropping the `display_name` database column or removing `displayName` from TypeScript interfaces: existing database functions, tournament model signatures (`SignedBy`), and RLS policies expect `display_name`. Keeping it populated with `username` preserves complete contract compatibility without breaking any downstream subsystems.

## Decisions

### Decision 1: Database Trigger & Backfill Migration
- **Choice:** Create a new migration `supabase/migrations/20260923143032_unify_username_and_display_name.sql` creating a trigger `trg_sync_profile_display_name` on `public.profiles`:
  ```sql
  CREATE OR REPLACE FUNCTION public.sync_profile_display_name()
  RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    NEW.display_name := NEW.username;
    RETURN NEW;
  END;
  $$;

  CREATE TRIGGER trg_sync_profile_display_name
    BEFORE INSERT OR UPDATE OF username, display_name ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.sync_profile_display_name();

  -- Backfill existing rows
  UPDATE public.profiles SET display_name = username WHERE display_name IS DISTINCT FROM username;
  ```
- **Rationale:** Ensures data integrity at the database layer regardless of whether profile rows are updated via client RPCs, Auth triggers (`handle_new_user`), or direct updates.
- **Alternatives Considered:**
  - *Only updating in client store*: Vulnerable to external updates, registration flows, or direct database operations.

### Decision 2: Store-Level Symmetric Updates
- **Choice:** In `apps/desktop/src/stores/userStore.ts` and `apps/web/src/stores/userStore.ts`, ensure `updateUsername` updates the store profile state with both `username` and `displayName: username`. When calling `supabaseService.profile.updateProfile`, pass `{ username, displayName: username }`.
- **Rationale:** Immediate optimistic or confirmed UI consistency across both desktop and web applications without waiting for a re-fetch.

### Decision 3: Streamlining Account Settings UI
- **Choice:** In `SettingsPage.tsx` and web `settings/page.tsx`, combine the display of username and visible name into a single clear section:
  - Account section shows:
    - Email (verified)
    - Username / Nombre Visible (with `UsernameEditor` displaying `@${username}`)
    - Rating (Elo)
- **Rationale:** Eliminates the confusing duplicate row where "Nombre de usuario" was editable but "Nombre Visible" showed a static, out-of-sync string.

### Decision 4: UI Identity Consistency
- **Choice:** Review and verify all profile display sites (`HomePage.tsx`, `App.tsx`, `Sidebar.tsx`, `FriendsPage.tsx`, `RankingPage.tsx`, `ProfilePage.tsx`). Since `displayName === username`, display calls `profile.username` (or `profile.displayName ?? profile.username`) consistently as the user's handle.

## Risks / Trade-offs

- **[Risk] Existing users with legacy display names might notice their name changed to their username** → **Mitigation:** This is explicitly the requested behavior ("Necesitamos que el username y el 'Nombre Visible' deben ser el mismo").
- **[Risk] Signed tournament models or historical records** → **Mitigation:** The `display_name` column and field are retained and synchronized to `username`, ensuring full serialization and deserialization compatibility with `SignedBy` in Rust and TypeScript.
