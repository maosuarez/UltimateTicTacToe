## Context

Completed games in Ultimate Tic Tac Toe are persisted to Supabase via `public.matches` and `public.match_moves`. While match history and replay queries work properly, user telemetry, leaderboard loading, and username identity management have significant gaps across both desktop and web:
- `user_stats` has strict RLS preventing client-side mutations (`No INSERT/UPDATE/DELETE policies for authenticated users`) under the assumption that database triggers would handle updates. However, no trigger was created on `public.matches`.
- When `matches` rows are inserted, `user_stats` remains unchanged (0 total matches, 0 wins, 0 losses, null `last_match_at`).
- `profiles.rating` remains at the 1000 default because rating changes are hardcoded to 0 during local/AI saves and never applied to profiles.
- `apps/desktop/src/services/supabase.service.ts` directly casts `row.user_stats as Record<string, unknown>` in `getGlobalRanking`. When PostgREST serializes joined one-to-one foreign keys as an array (`[{...}]`) or null, `rowToStats` crashes, resulting in `fetchGlobalRanking` failing and displaying permanent skeleton loaders.
- `useSaveCompletedMatch` saves matches asynchronously without re-fetching profile and stats in `userStore`, leaving the client UI stale after a game ends.
- In `handle_new_user()` (`20260919000001_guest_username_generation.sql`), user sign-up extracts the username via `split_part(NEW.email, '@', 1)` and ignores `raw_user_meta_data->>'username'`. Post-signup client attempts to update `username` fail silently under RLS because session tokens are not established at that instant.
- Sign-in requires an email address; users who expect to log in with their handle cannot do so.
- Account Settings on both platforms displays the email, display name, and rating, but does not display or allow editing the `username`.
- **Security & Integrity Vulnerabilities**:
  1. `matches_insert_authenticated` RLS policy used `WITH CHECK (true)`, allowing any signed-in user to insert matches with arbitrary `player_x_id` and `player_o_id` values, allowing malicious users to arbitrarily manipulate other players' stats.
  2. Public RPCs that return an email given a username without authentication expose private emails to anyone who enumerates usernames.
  3. Allowing local hot-seat matches to modify ratings allows players to inflate their ELO by beating themselves.

## Goals / Non-Goals

**Goals:**
- Implement an atomic PostgreSQL trigger (`trg_on_match_completed`) on `public.matches` to increment match counts, compute wins/losses/draws, update streaks, update move metrics, and record `last_match_at` in `user_stats`.
- Implement rating progression updating `profiles.rating` strictly for competitive online PvP matches (`mode = 'online'`), ensuring local hot-seat matches (`mode = 'local'`) have zero rating impact.
- Secure `public.matches` RLS so authenticated users can only insert matches in which they personally participated (`auth.uid() = player_x_id OR auth.uid() = player_o_id`).
- Implement credential-verified email resolution (`get_email_for_credentials`) to allow username login without exposing emails to unauthenticated scraping.
- Execute a one-time historical backfill in the migration to populate `user_stats` and update ratings for all past games already recorded in `public.matches`.
- Port the resilient `rowToStatsOrDefault` pattern to desktop `supabase.service.ts` so `getGlobalRanking` never crashes on array-wrapped or missing stats.
- Invalidate and refresh `userStore` (`fetchProfile`, `fetchRecentMatches`, `fetchGlobalRanking`) immediately when a completed match is saved in desktop and web.
- Update `handle_new_user()` in Postgres to respect `NEW.raw_user_meta_data->>'username'` so user-chosen usernames are persisted immediately on signup.
- Enable username viewing, editing, and uniqueness checking in Account Settings on both desktop and web.

**Non-Goals:**
- Altering the rules engine, board algorithms, or Tauri Rust IPC contracts.
- Persisting unranked practice games against AI Builder custom models (which deliberately bypass remote persistence).
- Implementing complex multi-tenant identity systems or external auth providers.

## Decisions

### 1. Database-Authoritative Trigger on `public.matches`
- **Choice**: Create a `SECURITY DEFINER` PostgreSQL trigger function `public.handle_match_completed()` that fires `AFTER INSERT ON public.matches`.
- **Rationale**: Both client-persisted matches (AI, local, custom agent) and server-persisted matches (`_finish_active_match` for online rooms) insert into `public.matches`. Centralizing stat aggregation in a Postgres trigger guarantees atomicity, honors RLS boundaries, and eliminates duplicate business logic across desktop, web, and mobile clients.

### 2. Rating & Streak Logic with Anti-Manipulation Rules
- **Win Streaks**: If the player won, `win_streak = win_streak + 1` and `best_win_streak = GREATEST(best_win_streak, win_streak)`. If the player lost, `win_streak = 0`. If drawn, `win_streak` remains unchanged.
- **Rating Adjustment**:
  - A match is rated only when `mode = 'online'` and both `player_x_id` and `player_o_id` are registered and distinct (`_match_is_rated`). Local, AI and guest-opponent matches count toward stats with a forced 0 delta on both sides.
  - A `BEFORE INSERT` trigger (`trg_match_rating_defaults`) writes the applied delta onto the row (overriding any client-sent value on unrated matches), so match history shows the same delta the rating moved by; the `AFTER INSERT` trigger then applies it.
  - For `NEW.mode = 'online'` (competitive PvP between two distinct registered users), apply server-specified rating delta (`rating_change_x` / `rating_change_o`) or standard Elo progression (+15 for victory, -10 for defeat, 0 for draw, clamped to minimum 100).
- **Average Move Time**: Recalculate rolling average move time using duration and total moves.

### 3. Strict Match Insertion RLS Authorization
- **Choice**: Replace the permissive policy on `public.matches`:
  ```sql
  DROP POLICY IF EXISTS matches_insert_authenticated ON public.matches;
  CREATE POLICY matches_insert_authenticated ON public.matches
    FOR INSERT TO authenticated
    WITH CHECK (
      auth.uid() = player_x_id OR auth.uid() = player_o_id
    );
  ```
  As implemented, the check additionally rejects client inserts of two-account online matches:
  ```sql
  WITH CHECK (
    (auth.uid() = player_x_id OR auth.uid() = player_o_id)
    AND NOT (mode = 'online' AND player_x_id IS NOT NULL AND player_o_id IS NOT NULL)
  )
  ```
- **Rationale**: Guarantees that no authenticated user can insert match records for third parties. Two-account online matches are archived exclusively by `_finish_active_match` (`SECURITY DEFINER`, owned by `postgres`, which has `BYPASSRLS`). Without the second clause a player could insert a fake online match naming a real opponent; combined with the rated-match rule, no client-inserted row can change any rating. The guest-opponent online save (`player_o_id` null) remains allowed.

### 4. Credential-Protected Username Sign-In via `get_email_for_credentials`
- **Choice**: Add a `SECURITY DEFINER` function using PostgreSQL `extensions.crypt`:
  ```sql
  CREATE OR REPLACE FUNCTION public.get_email_for_credentials(p_username text, p_password text)
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public, auth, extensions
  AS $$
  DECLARE
    v_email text;
    v_encrypted_pw text;
  BEGIN
    SELECT u.email, u.encrypted_password
    INTO v_email, v_encrypted_pw
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    WHERE lower(p.username) = lower(trim(p_username));

    IF NOT FOUND THEN
      RETURN NULL;
    END IF;

    IF v_encrypted_pw IS NOT NULL AND extensions.crypt(p_password, v_encrypted_pw) = v_encrypted_pw THEN
      RETURN v_email;
    END IF;

    RETURN NULL;
  END;
  $$;
  ```
  In `supabaseService.auth.signIn(identifier, password)`, if `!identifier.includes('@')`, call `get_email_for_credentials(identifier, password)`. If it returns null, fail with `invalid_credentials`. If valid, call `client.auth.signInWithPassword({ email, password })`.
- **Rationale**: Completely prevents email harvesting. Unauthenticated attackers receive nothing unless they already possess the correct password for the specified user.
- **Throttling**: Because the RPC verifies passwords outside Supabase Auth and its rate limits, failures are recorded per lower-cased username in `public.username_login_failures` (RLS enabled, no policies, no grants). After 5 failures within 15 minutes the password is not checked until the window passes; a success clears the username's failures. Exact-case username matches are preferred when names differ only by case.

### 5. Historical Backfill Query in SQL Migration
- **Choice**: Include an idempotent SQL script in the new migration that iterates over existing rows in `public.matches` ordered by `created_at ASC`, resetting and computing the accurate `user_stats` and `profiles.rating` for all existing users, respecting the rule that `mode = 'local'` does not alter rating.
- **Rationale**: Immediately repairs current account state without manual database intervention.

### 6. Username Extraction in `handle_new_user()`
- **Choice**: Update `handle_new_user()` in SQL to extract:
  ```sql
  initial_username := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'username'), ''),
    split_part(NEW.email, '@', 1)
  );
  ```
  If a collision on `profiles.username` occurs, append a short random numeric suffix to avoid failing the signup.
- **Rationale**: Supabase `auth.signUp` passes `{ options: { data: { username } } }`, which lands directly in `auth.users.raw_user_meta_data`. Capturing it in the auth insert trigger guarantees the profile row is created with the exact chosen username in the same transaction, avoiding RLS token issues.

### 7. Account Settings Username Editor (Desktop & Web)
- **Choice**: In `SettingsAccount` (`SettingsPage.tsx` on desktop and `settings/page.tsx` on web), add a dedicated "Username" row displaying the current username with an "Edit" button.
- **Form State**: In edit mode, render an input with validation (min 3 chars, alphanumeric/underscore) and a Save button.
- **Validation**: Check availability via `checkUsernameAvailable(newUsername)`. If unique, call `supabaseService.profile.updateProfile(userId, { username: newUsername })` and update the local profile store.

### 8. Resilient `rowToStatsOrDefault` in Desktop
- **Choice**: Implement `rowToStatsOrDefault` in `apps/desktop/src/services/supabase.service.ts` matching the web app implementation to handle array, single object, or null payloads from PostgREST relational joins.

### 9. Client Store Synchronization
- **Choice**: In `apps/desktop/src/hooks/useSaveCompletedMatch.ts` and `apps/web/src/app/play/page.tsx`, dispatch `fetchProfile(userId)`, `fetchRecentMatches(userId)`, and `fetchGlobalRanking()` on `useUserStore` upon successful match persistence.

## Risks / Trade-offs

- **[Risk] Match insertion spoofing** → *Mitigation*: Hardened RLS policy ensures `auth.uid() IN (player_x_id, player_o_id)`.
- **[Risk] Email enumeration / scraping** → *Mitigation*: `get_email_for_credentials` validates password via `extensions.crypt` before revealing email, returning `NULL` on any credential failure.
- **[Risk] Self-play ELO inflation via local hot-seat games** → *Mitigation*: The trigger explicitly checks `mode = 'local'` and assigns 0 rating change, restricting rating progression strictly to online PvP matches.
- **[Risk] Password guessing through the username RPC** → *Mitigation*: Per-username throttle (5 failures / 15 minutes) inside `get_email_for_credentials`.
- **[Note] Move timestamps** → `match_moves.timestamp_ms` is `integer`, i.e. milliseconds since match start (as `_finish_active_match` writes it), never a wall-clock epoch.

