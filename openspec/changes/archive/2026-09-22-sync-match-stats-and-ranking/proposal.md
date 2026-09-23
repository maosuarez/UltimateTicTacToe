## Why

When games conclude (AI, local, or online) in both desktop and web applications, match records and move logs are successfully saved to `public.matches` and `public.match_moves` (visible in Recent Matches and Replays). However, player telemetry, ranking integrity, security boundaries, and identity management have critical deficiencies:
1. `user_stats` is never updated upon match completion because no database trigger or update procedure exists, leaving wins, losses, draws, win streaks, move counts, and `last_match_at` permanently at 0/null on both web and desktop.
2. `profiles.rating` is never adjusted, and `rating_change_x`/`rating_change_o` default to 0, preventing ranking point progression.
3. The dashboard hero subtitle defaults to "You haven't played any matches yet." because `stats.lastMatchAt` remains null despite recorded matches.
4. The dashboard statistics row displays zero wins and "no matches" win rate because `stats` is empty/zeroed.
5. The Global Ranking view fails or renders blank skeleton placeholders on desktop due to unhandled array/null relational joins from PostgREST, and lacks live win synchronization.
6. The frontend store does not automatically refresh profile and stats upon match save completion in desktop and web play.
7. User registration ignores the username chosen in the sign-up form (e.g. `maosuarez`), defaulting instead to the email prefix (e.g. `maosuarezbarrer`), because `handle_new_user()` does not read `raw_user_meta_data->>'username'` and client-side post-signup updates fail under RLS before authentication tokens are established.
8. Users cannot sign in using their chosen username (only email is accepted), and registration does not validate unique availability before submission.
9. In Account Settings (on both desktop and web), the username is neither displayed nor editable, preventing users from viewing or updating their unique handle.
10. **Security & Result Faking**: The `matches_insert_authenticated` RLS policy currently checks `WITH CHECK (true)`, allowing any signed-in user to insert matches with arbitrary `player_x_id` and `player_o_id` values, allowing malicious users to arbitrarily manipulate other players' stats.
11. **Privacy & Email Harvesting**: An unauthenticated lookup of email by username would expose private email addresses to anyone scraping handles.
12. **Rating Manipulation via Local Games**: If local hot-seat matches alter rating, players can easily inflate their competitive ELO by beating themselves on the same device.

Resolving these issues uniformly across database triggers, RLS policies, RPCs, services, and UI components in both desktop and web applications will deliver accurate telemetry, reliable ranking, sound security, and complete identity control.

## What Changes

- **Automated Database Trigger & Stats Synchronization**: Introduce a PostgreSQL trigger (`trg_on_match_completed`) on `public.matches` that executes `AFTER INSERT` to atomically update `user_stats` (incrementing total matches, wins, losses, draws, win streak, best win streak, total moves, average move time, and `last_match_at`) for participating registered players across game modes.
- **Rating Integrity & Restriction**: Restrict `profiles.rating` adjustments exclusively to competitive online PvP matches (`mode = 'online'`). Local hot-seat matches (`mode = 'local'`) strictly yield 0 rating change to prevent self-play rating manipulation.
- **Strict RLS for Match Insertion**: Harden `public.matches` RLS (`matches_insert_authenticated`) to require `WITH CHECK (auth.uid() = player_x_id OR auth.uid() = player_o_id)` so users can only insert matches in which they personally participated.
- **Credential-Protected Username Sign-In**: Implement a secure RPC `get_email_for_credentials(p_username, p_password)` using `extensions.crypt` so that an email address is only returned upon valid password verification, preventing unauthenticated email scraping and enumeration.
- **Historical Backfill Migration**: Provide a SQL migration routine to backfill `user_stats` and `profiles.rating` from existing recorded matches while preserving competitive rating rules.
- **Resilient Global Ranking Parser**: Ensure `getGlobalRanking` across desktop and web safely parses joined `user_stats` whether returned as an array, an object, or null (`rowToStatsOrDefault`).
- **Post-Match User Store Invalidation & Refresh**: Trigger a store refresh (`fetchProfile`, `fetchRecentMatches`, `fetchGlobalRanking`) when matches finish saving, ensuring immediate UI reactivity across desktop and web without page reload.
- **Registration Username Preservation**: Update the `handle_new_user()` trigger to prioritize `NEW.raw_user_meta_data->>'username'`, falling back to email prefix only if absent, ensuring user-chosen usernames are respected on signup.
- **Unique Username Validation & Availability Check**: Enforce and validate username uniqueness during sign-up on both desktop and web, preventing duplicate conflicts.
- **Account Settings Username Management**: Update the Account section in Settings on both desktop (`SettingsPage.tsx`) and web (`settings/page.tsx`) to display the user's username and provide an inline editor with uniqueness validation.

## Capabilities

### New Capabilities
<!-- No new standalone capability folders needed; all requirements integrate with cloud-backend and user identity/settings -->

### Modified Capabilities
- `cloud-backend`: Add requirements for automated match telemetry synchronization, rating integrity safeguards, strict match insertion RLS, credential-protected username login, historical backfills, resilient ranking joins, signup username extraction from metadata, and unique username updates in account settings.

## Non-Goals
- Changing game rules, engine algorithms, or Tauri Rust IPC contracts.
- Persisting unranked practice games against AI Builder custom models.
- Changing third-party OAuth provider mechanisms or password hashing schemes.

## Acceptance Criteria
- Inserting any completed match into `public.matches` updates `user_stats` (wins, losses, draws, win streak, total matches, total moves, last_match_at) for registered players.
- Local hot-seat matches (`mode = 'local'`) do NOT alter `profiles.rating` (rating change is strictly 0).
- Only authenticated users who are participants (`auth.uid() = player_x_id OR auth.uid() = player_o_id`) can insert match rows into `public.matches`.
- Querying for an email by username without providing the matching password returns null, completely preventing email address enumeration.
- Existing recorded matches are backfilled into `user_stats` accurately.
- Desktop and Web Global Ranking properly renders registered users with their username, rating, and win counts without throwing or stalling on skeleton placeholders.
- The Home page on desktop and web displays the user's current rating, wins count, win rate percentage, and "Last match X time ago."
- Completing a game immediately triggers a refresh of the user's profile and stats in the client store.
- Signing up with a specific username (e.g., `maosuarez`) assigns that username to `profiles.username`, not the email prefix (`maosuarezbarrer`).
- Users can log in using either their email address or their unique username on both desktop and web.
- Account Settings on desktop and web displays the username and allows updating it, validating uniqueness before saving.

## Impact

- Database: New Supabase migration adding `trg_on_match_completed`, updated `matches_insert_authenticated` RLS policy, `handle_new_user()`, `get_email_for_credentials()` RPC, and backfill script.
- Desktop App: `apps/desktop/src/services/supabase.service.ts`, `apps/desktop/src/hooks/useSaveCompletedMatch.ts`, `apps/desktop/src/pages/HomePage.tsx`, `apps/desktop/src/pages/SettingsPage.tsx`, `apps/desktop/src/pages/LoginPage.tsx`.
- Web App: `apps/web/src/services/supabase.service.ts`, `apps/web/src/app/settings/page.tsx`, `apps/web/src/app/account/page.tsx`, `apps/web/src/app/play/page.tsx`.
- Contracts & Types: Non-breaking updates to `UserProfile` / profile update methods.
